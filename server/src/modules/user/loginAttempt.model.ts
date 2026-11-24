import mongoose, { Schema } from 'mongoose';

const FAILS_ALLOWED = 5;
const LOCK_MS = 15 * 60 * 1000;

// One row per email, removed by a TTL index, so the table cannot grow without limit
// and a lock survives a server restart.
const LoginAttempt = mongoose.model('LoginAttempt', new Schema({
  email: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}));

export async function isLocked(email: string) {
  const row = await LoginAttempt.findOne({ email, expiresAt: { $gt: new Date() } }).lean();
  return !!row && row.count >= FAILS_ALLOWED;
}

export async function recordFailure(email: string) {
  const now = new Date();
  await LoginAttempt.deleteOne({ email, expiresAt: { $lte: now } });
  await LoginAttempt.updateOne(
    { email },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + LOCK_MS) } },
    { upsert: true },
  ).catch((err) => {
    // two first failures at once: the loser retries as a plain increment
    if (err?.code !== 11000) throw err;
    return LoginAttempt.updateOne({ email }, { $inc: { count: 1 } });
  });
}

export const clearFailures = (email: string) => LoginAttempt.deleteOne({ email });

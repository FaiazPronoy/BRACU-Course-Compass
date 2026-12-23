import httpStatus from 'http-status';
import mongoose, { Schema } from 'mongoose';
import AppError from '../../errors/AppError';

const FAILS_ALLOWED = 5;
const LOCK_MS = 15 * 60 * 1000;

// One row per email, removed by a TTL index, so the table cannot grow without limit
// and a lock survives a server restart.
const LoginAttempt = mongoose.model('LoginAttempt', new Schema({
  email: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}));

// Counts a try before the password is checked, so guesses sent together cannot
// all get in ahead of the lock. A right password clears the count.
export async function takeTry(email: string) {
  const now = new Date();
  await LoginAttempt.deleteOne({ email, expiresAt: { $lte: now } });
  const count = () => LoginAttempt.findOneAndUpdate(
    { email },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + LOCK_MS) } },
    { upsert: true, new: true },
  );
  // two first tries at once: the loser finds the row on its second go
  const row = await count().catch((err) => {
    if (err?.code !== 11000) throw err;
    return count();
  });
  if (row!.count > FAILS_ALLOWED) {
    throw new AppError(httpStatus.TOO_MANY_REQUESTS, 'Too many wrong tries. Please wait 15 minutes.');
  }
}

export const clearFailures = (email: string) => LoginAttempt.deleteOne({ email });

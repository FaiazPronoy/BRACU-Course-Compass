import crypto from 'crypto';
import mongoose, { Schema, Types } from 'mongoose';

export type TokenPurpose = 'verify' | 'reset';

const LIFETIME: Record<TokenPurpose, number> = { verify: 24 * 60 * 60 * 1000, reset: 30 * 60 * 1000 };

const authTokenSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  purpose: { type: String, enum: ['verify', 'reset'], required: true },
  // only the hash is stored, so a leaked database cannot be used to take over accounts
  hash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  usedAt: { type: Date, default: null },
});

const AuthToken = mongoose.model('AuthToken', authTokenSchema);

const hashOf = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export async function issueToken(user: Types.ObjectId, purpose: TokenPurpose) {
  await AuthToken.deleteMany({ user, purpose });
  const token = crypto.randomBytes(32).toString('hex');
  await AuthToken.create({ user, purpose, hash: hashOf(token), expiresAt: new Date(Date.now() + LIFETIME[purpose]) });
  return token;
}

/** Spends the token. One atomic update, so two requests at once cannot both use it. */
export async function redeemToken(token: string, purpose: TokenPurpose) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const now = new Date();
  const row = await AuthToken.findOneAndUpdate(
    { hash: hashOf(token), purpose, usedAt: null, expiresAt: { $gt: now } },
    { usedAt: now },
  );
  return row?.user ?? null;
}

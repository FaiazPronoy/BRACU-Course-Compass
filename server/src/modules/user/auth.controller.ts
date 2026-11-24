import bcrypt from 'bcrypt';
import { Request, Response } from 'express';
import httpStatus from 'http-status';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import config from '../../config';
import AppError from '../../errors/AppError';
import { sendMail } from '../../utils/mailer';
import { issueToken, redeemToken } from './authToken.model';
import { clearFailures, isLocked, recordFailure } from './loginAttempt.model';
import User, { DEPARTMENTS, IUser, publicUser } from './user.model';

// BRACU gives students @g.bracu.ac.bd and staff @bracu.ac.bd
export const bracuEmail = z
  .string()
  .trim()
  .toLowerCase()
  .email('That email does not look right.')
  .refine((e) => /@(g\.)?bracu\.ac\.bd$/.test(e), 'Use your BRACU email (@g.bracu.ac.bd).');

const password = z.string().min(8, 'Use at least 8 characters for the password.').max(72, 'Use 72 characters or fewer.');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Tell us your name.').max(60),
  email: bracuEmail,
  password,
  department: z.enum(DEPARTMENTS).default('CSE'),
});

const COOKIE_MS = 7 * 24 * 60 * 60 * 1000;

// compared against when the email is unknown, so both paths take the same time
const dummyHash = bcrypt.hashSync('no account has this password', 12);

export const signIn = (res: Response, user: IUser) => {
  const token = jwt.sign({ id: user._id, v: user.tokenVersion ?? 0 }, config.jwt_access_secret!, {
    expiresIn: config.jwt_access_expires_in as any,
  });
  res.cookie('authToken', token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    maxAge: COOKIE_MS,
  });
};

export const sendVerification = async (user: IUser) => {
  const token = await issueToken(user._id, 'verify');
  await sendMail(
    user.email,
    'Confirm your BRACU Course Compass email',
    `Open this link to confirm your email. It works for 24 hours.\n\n${config.public_url}/verify?token=${token}`,
  );
};

export const register = async (req: Request, res: Response) => {
  const body = registerSchema.parse(req.body);
  if (await User.exists({ email: body.email })) {
    throw new AppError(httpStatus.CONFLICT, 'There is already an account with that email.');
  }
  const user = await User.create({ ...body, ...(config.require_verified_email ? { emailVerified: false } : {}) });
  if (config.require_verified_email) await sendVerification(user);
  signIn(res, user);
  res.status(201).json({ user: publicUser(user) });
};

export const login = async (req: Request, res: Response) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const given = String(req.body?.password || '');
  if (!email || !given) {
    throw new AppError(httpStatus.BAD_REQUEST, 'Enter your email and password.');
  }
  if (await isLocked(email)) {
    throw new AppError(httpStatus.TOO_MANY_REQUESTS, 'Too many wrong tries. Please wait 15 minutes.');
  }

  const user = await User.findOne({ email }).select('+password');
  // the same message and the same work whether the email exists or not, so the
  // form cannot be used to find out who has an account
  const ok = await bcrypt.compare(given, user?.password || dummyHash);
  if (!user || !user.password || !ok) {
    await recordFailure(email);
    throw new AppError(httpStatus.UNAUTHORIZED, 'Wrong email or password.');
  }

  await clearFailures(email);
  signIn(res, user);
  res.json({ user: publicUser(user) });
};

export const logout = (req: Request, res: Response) => {
  res.clearCookie('authToken');
  res.json({ message: 'Signed out' });
};

export const logoutAll = async (req: Request, res: Response) => {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  res.clearCookie('authToken');
  res.json({ message: 'Signed out everywhere' });
};

export const me = (req: Request, res: Response) => {
  res.json({ user: publicUser(req.user), savedCourses: req.user.savedCourses });
};

export const verifyEmail = async (req: Request, res: Response) => {
  const userId = await redeemToken(String(req.body?.token || ''), 'verify');
  if (!userId) throw new AppError(httpStatus.BAD_REQUEST, 'That link is not valid any more.');
  await User.updateOne({ _id: userId }, { emailVerified: true });
  res.json({ message: 'Email confirmed' });
};

export const resendVerification = async (req: Request, res: Response) => {
  if (req.user.emailVerified === false) await sendVerification(req.user);
  res.json({ message: 'If your email needs confirming, a new link is on its way.' });
};

const FORGOT_REPLY = 'If that email has an account, a reset link is on its way.';

export const forgotPassword = async (req: Request, res: Response) => {
  const parsed = bracuEmail.safeParse(req.body?.email);
  const user = parsed.success ? await User.findOne({ email: parsed.data }) : null;
  if (user) {
    const token = await issueToken(user._id, 'reset');
    await sendMail(
      user.email,
      'Reset your BRACU Course Compass password',
      `Open this link to choose a new password. It works for 30 minutes.\n\n${config.public_url}/reset?token=${token}\n\nIf this was not you, ignore this email.`,
    );
  }
  res.json({ message: FORGOT_REPLY });
};

export const resetPassword = async (req: Request, res: Response) => {
  const next = password.parse(req.body?.password);
  const userId = await redeemToken(String(req.body?.token || ''), 'reset');
  if (!userId) throw new AppError(httpStatus.BAD_REQUEST, 'That link is not valid any more.');
  const user = await User.findById(userId).select('+password');
  if (!user) throw new AppError(httpStatus.BAD_REQUEST, 'That link is not valid any more.');
  user.password = next;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1; // every existing session ends
  await user.save();
  await clearFailures(user.email);
  res.json({ message: 'Password changed. Sign in with the new one.' });
};

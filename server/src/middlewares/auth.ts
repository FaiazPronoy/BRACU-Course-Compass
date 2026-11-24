import { NextFunction, Request, Response } from 'express';
import httpStatus from 'http-status';
import jwt, { JwtPayload } from 'jsonwebtoken';
import config from '../config';
import AppError from '../errors/AppError';
import catchAsync from '../utils/catchAsync';
import User from '../modules/user/user.model';

const userFrom = async (token?: string) => {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, config.jwt_access_secret!) as JwtPayload;
    const user = await User.findById(decoded.id);
    // bumping tokenVersion ends every session issued before it
    return user && (decoded.v ?? 0) === (user.tokenVersion ?? 0) ? user : null;
  } catch {
    return null;
  }
};

// Middleware for protected routes. Pass roles to restrict further, e.g. auth('admin').
const auth = (...requiredRoles: string[]) => {
  return catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const user = await userFrom(req.cookies?.authToken);
    if (!user) {
      throw new AppError(httpStatus.UNAUTHORIZED, 'Please sign in first.');
    }

    // the role is read from the database rather than the token, so changing
    // someone's role takes effect without waiting for their token to expire
    if (requiredRoles.length && !requiredRoles.includes(user.role)) {
      throw new AppError(httpStatus.FORBIDDEN, 'You do not have permission to do that.');
    }

    req.user = user;
    next();
  });
};

// for pages anyone can read, where a signed-in reader sees a little more
// (their own vote, whether they saved a course)
export const optionalAuth = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
  const user = await userFrom(req.cookies?.authToken);
  if (user) req.user = user;
  next();
});

// Public posts carry a student's name, so the email must be proven first.
// Accounts from before verification have no flag and are left alone.
export const verifiedEmail = (req: Request, res: Response, next: NextFunction) => {
  if (config.require_verified_email && req.user?.emailVerified === false) {
    return next(new AppError(httpStatus.FORBIDDEN, 'Confirm your email before posting.'));
  }
  next();
};

// A browser cannot add this header to a cross-site form, and CORS refuses it from
// another origin's script, so a request carrying it came from this app.
export const requireAppHeader = (req: Request, res: Response, next: NextFunction) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'CourseCompass') {
    return next(new AppError(httpStatus.FORBIDDEN, 'That request was not sent by this site.'));
  }
  next();
};

export default auth;

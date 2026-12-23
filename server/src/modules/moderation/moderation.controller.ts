import { Request, Response } from 'express';
import httpStatus from 'http-status';
import { Types } from 'mongoose';
import { z } from 'zod';
import AppError from '../../errors/AppError';
import { mustBeId } from '../../utils/ownership';
import { pageOf, setTotal } from '../../utils/paginate';
import Answer from '../forum/answer.model';
import Thread from '../forum/thread.model';
import Review from '../review/review.model';
import ReviewComment from '../review/reviewComment.model';
import { audit, AuditLog, REASONS, Report, TARGETS } from './moderation.model';

const models = { review: Review, comment: ReviewComment, thread: Thread, answer: Answer } as Record<string, any>;

const reportSchema = z.object({
  targetType: z.enum(TARGETS),
  target: z.string().trim(),
  reason: z.enum(REASONS),
  detail: z.string().trim().max(300).default(''),
});

const excerptOf = (doc: any) => String(doc.body ?? doc.text ?? doc.title ?? '').slice(0, 200);

export const createReport = async (req: Request, res: Response) => {
  const body = reportSchema.parse(req.body);
  mustBeId(body.target, 'That post');
  const doc = await models[body.targetType].findById(body.target);
  if (!doc) throw new AppError(httpStatus.NOT_FOUND, 'That post does not exist.');
  if (String(doc.author) === String(req.user._id)) {
    throw new AppError(httpStatus.BAD_REQUEST, 'You cannot report your own post.');
  }
  try {
    const report = await Report.create({ ...body, reporter: req.user._id, excerpt: excerptOf(doc) });
    res.status(201).json({ _id: report._id, target: report.target, status: report.status });
  } catch (err: any) {
    if (err?.code === 11000) throw new AppError(httpStatus.CONFLICT, 'You have already reported this.');
    throw err;
  }
};

export const listReports = async (req: Request, res: Response) => {
  const status = (['open', 'removed', 'dismissed'] as const).find((s) => s === req.query.status) ?? 'open';
  const { limit, skip } = pageOf(req, 50);
  const [rows, total] = await Promise.all([
    Report.find({ status }).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('reporter', 'name').lean(),
    Report.countDocuments({ status }),
  ]);
  setTotal(res, total);
  res.json(rows);
};

// children first, so a retry after a failure finishes the job
async function removeTarget(type: string, id: Types.ObjectId) {
  if (type === 'review') {
    await ReviewComment.deleteMany({ review: id });
    await Review.deleteOne({ _id: id });
  } else if (type === 'comment') {
    await ReviewComment.deleteOne({ _id: id });
  } else if (type === 'thread') {
    await Answer.deleteMany({ thread: id });
    await Thread.deleteOne({ _id: id });
  } else {
    const answer = await Answer.findById(id);
    if (!answer) return;
    await Thread.updateOne({ _id: answer.thread, acceptedAnswer: answer._id }, { acceptedAnswer: null });
    await answer.deleteOne();
    await Thread.updateOne({ _id: answer.thread }, { answerCount: await Answer.countDocuments({ thread: answer.thread }) });
  }
}

export const resolveReport = async (req: Request, res: Response) => {
  mustBeId(req.params.id, 'That report');
  const { action } = z.object({ action: z.enum(['remove', 'dismiss']) }).parse(req.body);
  const report = await Report.findById(req.params.id);
  if (!report) throw new AppError(httpStatus.NOT_FOUND, 'That report does not exist.');
  if (report.status !== 'open') throw new AppError(httpStatus.CONFLICT, 'That report is already closed.');

  if (action === 'remove') await removeTarget(report.targetType, report.target);
  const status = action === 'remove' ? 'removed' : 'dismissed';
  // every open report on the same post is answered by this one decision
  const scope = action === 'remove' ? { target: report.target, status: 'open' as const } : { _id: report._id };
  await Report.updateMany(scope, { status, handledBy: req.user._id, handledAt: new Date() });
  await audit(req.user, action === 'remove' ? 'report_removed' : 'report_dismissed', report.target, `${report.targetType}: ${report.reason}`);
  res.json({ status });
};

export const listAudit = async (req: Request, res: Response) => {
  const { limit, skip } = pageOf(req, 50);
  const [rows, total] = await Promise.all([
    AuditLog.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(),
  ]);
  setTotal(res, total);
  res.json(rows);
};

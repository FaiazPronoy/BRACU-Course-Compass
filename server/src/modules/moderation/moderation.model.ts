import mongoose, { Schema, Types } from 'mongoose';

export const TARGETS = ['review', 'comment', 'thread', 'answer'] as const;
export const REASONS = ['abusive', 'personal', 'false', 'spam', 'other'] as const;

const reportSchema = new Schema(
  {
    targetType: { type: String, enum: TARGETS, required: true },
    target: { type: Schema.Types.ObjectId, required: true, index: true },
    reporter: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reason: { type: String, enum: REASONS, required: true },
    detail: { type: String, default: '', trim: true, maxlength: 300 },
    excerpt: { type: String, default: '' },
    status: { type: String, enum: ['open', 'removed', 'dismissed'], default: 'open', index: true },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User' },
    handledAt: Date,
  },
  { timestamps: true }
);
// the database, not just the page, stops one person piling reports on one post
reportSchema.index({ target: 1, reporter: 1 }, { unique: true, partialFilterExpression: { status: 'open' } });

export const Report = mongoose.model('Report', reportSchema);

// append only: nothing in the app updates or deletes these rows
const auditSchema = new Schema({
  actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  actorName: { type: String, required: true },
  action: { type: String, required: true, index: true },
  target: { type: String, default: '' },
  detail: { type: String, default: '', maxlength: 200 },
  createdAt: { type: Date, default: Date.now, index: true },
});

export const AuditLog = mongoose.model('AuditLog', auditSchema);

export const audit = (actor: { _id: Types.ObjectId; name: string }, action: string, target: unknown, detail = '') =>
  AuditLog.create({ actor: actor._id, actorName: actor.name, action, target: String(target), detail: detail.slice(0, 200) });

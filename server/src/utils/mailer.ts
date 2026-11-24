import mongoose, { Schema } from 'mongoose';
import nodemailer from 'nodemailer';
import config from '../config';

// Without SMTP, development and tests keep mail in a collection instead of sending it.
const DevMail = mongoose.model('DevMail', new Schema({
  to: { type: String, required: true, index: true },
  subject: String,
  text: String,
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 },
}));

export async function sendMail(to: string, subject: string, text: string) {
  if (config.smtp.host) {
    const transport = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    });
    await transport.sendMail({ from: config.smtp.from, to, subject, text });
    return;
  }
  if (config.isProduction) {
    console.warn('Mail is not configured, so a message was not sent.');
    return;
  }
  await DevMail.create({ to, subject, text });
}

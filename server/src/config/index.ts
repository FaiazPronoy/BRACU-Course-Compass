import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env') });

const client_urls = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((s) => s.trim());
const smtp_host = process.env.SMTP_HOST || '';
const isProduction = process.env.NODE_ENV === 'production';

export default {
  NODE_ENV: process.env.NODE_ENV,
  port: process.env.PORT || 3000,
  database_url: process.env.DATABASE_URL,
  jwt_access_secret: process.env.JWT_ACCESS_SECRET,
  jwt_access_expires_in: process.env.JWT_ACCESS_EXPIRES_IN || '7d',
  super_admin_email: process.env.SUPER_ADMIN_EMAIL,
  super_admin_password: process.env.SUPER_ADMIN_PASSWORD,
  // where the site runs during development; in production the API serves the
  // built client itself, so no cross-origin request is ever made
  client_urls,
  // links in emails use this, never the request's Host header, which a caller controls
  public_url: (process.env.PUBLIC_URL || client_urls[0]).replace(/\/$/, ''),
  rate_limit_auth: Number(process.env.RATE_LIMIT_AUTH) || 30,
  smtp: {
    host: smtp_host,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'BRACU Course Compass <no-reply@localhost>',
  },
  // a live site with no mail service could never deliver a link, so it cannot demand one
  require_verified_email: !!smtp_host || !isProduction,
  isProduction,
};

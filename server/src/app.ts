import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Application, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import helmet from 'helmet';
import mongoose from 'mongoose';
import path from 'path';

import config from './config';
import { requireAppHeader } from './middlewares/auth';
import globalErrorHandler from './middlewares/globalErrorHandler';
import notFound from './middlewares/notFound';
import router from './routes';

const app: Application = express();

app.disable('x-powered-by');
// Render puts one proxy in front of the app; without this every visitor shares an IP
if (config.isProduction) app.set('trust proxy', 1);

app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      // Ant Design and the note editor set inline styles
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      imgSrc: ["'self'", 'data:', 'https://i.ytimg.com'],
      frameSrc: ['https://www.youtube-nocookie.com'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: config.isProduction ? [] : null,
    },
  },
}));

// notes can be long, so the limit is above the default 100kb
app.use(express.json({ limit: '400kb' }));
app.use(cookieParser());
app.use(cors({ origin: config.client_urls, credentials: true }));

app.get('/api/v1/health', (req: Request, res: Response) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'unavailable' });
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.rate_limit_auth,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many tries from this network. Please wait a few minutes.' },
});
// the last two send mail to an address the caller chose
for (const route of ['auth/login', 'auth/register', 'auth/forgot', 'auth/reset', 'auth/verify', 'auth/resend-verification', 'me/email']) {
  app.use(`/api/v1/${route}`, authLimiter);
}

app.use('/api/v1', requireAppHeader, router);
app.use('/api', notFound);

// In production the built client (client/dist) is served from here, so the
// site and the API share one address and one deploy. Any path that is not a
// file falls back to index.html for the client-side router.
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist, { maxAge: '7d', index: false }));
  app.get('*', (req: Request, res: Response) => res.sendFile(path.join(clientDist, 'index.html')));
} else {
  app.get('/', (req: Request, res: Response) => {
    res.send('BRACU Course Compass API');
  });
}

app.use(notFound);
app.use(globalErrorHandler);

export { app };

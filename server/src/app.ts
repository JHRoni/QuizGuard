import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { config } from './config';
import { errorHandler, notFound } from './lib/http';
import { requireAuth } from './middleware/auth';
import { authRouter } from './routes/auth';
import { teacherRouter } from './routes/teacher';
import { studentRouter } from './routes/student';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // requests arrive through the Next.js proxy
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '3mb' }));
  app.use(cookieParser());
  app.use(
    morgan('dev', {
      // autosave runs every few seconds per student: keep the log readable
      skip: (req, res) => res.statusCode < 400 && /\/(autosave|monitor)$/.test(req.path),
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, time: new Date() });
  });
  app.use('/api/auth', authRouter);
  app.use('/api/teacher', requireAuth('TEACHER'), teacherRouter);
  app.use('/api/student', requireAuth('STUDENT'), studentRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

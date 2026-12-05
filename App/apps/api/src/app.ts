import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { prisma } from './core/db.js';
import { errorHandler } from './core/errorHandler.js';
import { apiRateLimiter } from './core/rateLimit.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { accessRouter } from './modules/access/access.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { studentsRouter } from './modules/students/students.routes.js';
import { electionsRouter } from './modules/elections/elections.routes.js';
import { candidatesRouter } from './modules/candidates/candidates.routes.js';
import { voterRollRouter } from './modules/voter-roll/voterRoll.routes.js';
import {
  castRouter,
  credentialRouter,
} from './modules/voting/voting.routes.js';
import { resultsRouter } from './modules/results/results.routes.js';
import { auditRouter } from './modules/audit/audit.routes.js';
import { settingsRouter } from './modules/settings/settings.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(apiRateLimiter);

  app.get('/public/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.status(200).json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/access', accessRouter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/students', studentsRouter);
  app.use('/api/v1/elections', electionsRouter);
  app.use('/api/v1/elections/:electionId/candidates', candidatesRouter);
  app.use('/api/v1/elections/:electionId/voters', voterRollRouter);
  app.use('/api/v1/elections/:electionId/credentials', credentialRouter);
  app.use('/api/v1/elections/:electionId/results', resultsRouter);
  app.use('/api/v1/elections/:electionId/audit-events', auditRouter);
  app.use('/api/v1/audit-events', auditRouter);
  app.use('/api/v1/settings', settingsRouter);
  app.use('/cast/v1', castRouter);

  app.use(errorHandler);
  return app;
}

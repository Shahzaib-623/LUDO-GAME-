import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { ENGINE_VERSION } from '@ludo/shared';
import { createAuthRouter } from './routes/auth.js';
import { createStatsRouter } from './routes/stats.js';

export interface AppConfig {
  clientUrl: string;
}

/**
 * Creates the Express application with security middleware and health endpoint.
 */
export function createApp(config: AppConfig): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: config.clientUrl,
      credentials: true,
    }),
  );
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'ludo-server',
      engineVersion: ENGINE_VERSION,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRouter());
  app.use('/api', createStatsRouter());

  return app;
}

import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { LlmClient } from './ai/llmClient.js';
import type { AppConfig } from './config/appConfig.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { createAdminRouter } from './routes/admin.js';
import { createAuthRouter } from './routes/auth.js';
import { healthRouter } from './routes/health.js';
import { createOfferRouter } from './routes/offers.js';
import { createPitchDeckRouter } from './routes/pitchDecks.js';
import { createPitchSessionRouter } from './routes/pitchSessions.js';
import { createStartupRouter } from './routes/startups.js';

export interface AppDependencies {
  /** AI client for deck extraction and investors; null when no Gemini key is configured. Tests inject a fake. */
  llm?: LlmClient | null;
}

/** Builds the Express app without starting a server, so tests can use it directly. */
export function createApp(config: AppConfig, deps: AppDependencies = {}): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api/health', healthRouter);
  app.use('/api/auth', createAuthRouter(config));
  app.use('/api/admin', createAdminRouter(config));
  app.use('/api/startups', createStartupRouter(config));
  app.use('/api/pitch-decks', createPitchDeckRouter(config, deps.llm ?? null));
  app.use('/api/pitch-sessions', createPitchSessionRouter(config, deps.llm ?? null));
  app.use('/api/offers', createOfferRouter(config, deps.llm ?? null));

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

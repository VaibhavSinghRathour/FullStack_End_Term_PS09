import { Router } from 'express';
import { getDatabaseStatus, type DatabaseStatus } from '../db/connection.js';
import { sendSuccess } from '../lib/apiResponse.js';

export interface HealthData {
  status: 'ok' | 'degraded';
  service: 'shark-tank-arena-api';
  database: DatabaseStatus;
  uptimeSeconds: number;
  timestamp: string;
}

export const healthRouter = Router();

// Reports the database state honestly; never includes connection details.
healthRouter.get('/', (_req, res) => {
  const database = getDatabaseStatus();
  const data: HealthData = {
    status: database === 'connected' ? 'ok' : 'degraded',
    service: 'shark-tank-arena-api',
    database,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
  sendSuccess(
    res,
    data,
    data.status === 'ok' ? 'API is healthy' : 'API is running but the database is unavailable',
  );
});

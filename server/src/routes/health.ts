import { Router } from 'express';
import { sendSuccess } from '../lib/apiResponse.js';

export interface HealthData {
  status: 'ok';
  service: 'shark-tank-arena-api';
  uptimeSeconds: number;
  timestamp: string;
}

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const data: HealthData = {
    status: 'ok',
    service: 'shark-tank-arena-api',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
  sendSuccess(res, data, 'API is healthy');
});

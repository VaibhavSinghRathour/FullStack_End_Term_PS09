import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp({ clientOrigin: env.CLIENT_ORIGIN });

const server = app.listen(env.PORT, () => {
  console.info(
    `[server] Shark Tank Arena API listening on http://localhost:${String(env.PORT)} (${env.NODE_ENV})`,
  );
});

function shutdown(signal: string): void {
  console.info(`[server] ${signal} received, shutting down…`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => {
  shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});

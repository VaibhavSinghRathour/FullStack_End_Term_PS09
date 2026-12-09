import { createGeminiClient } from './ai/geminiClient.js';
import { createApp } from './app.js';
import { buildAppConfig } from './config/appConfig.js';
import { loadEnv, type Env } from './config/env.js';
import { connectDatabase, disconnectDatabase, registerConnectionLogging } from './db/connection.js';

const RETRY_DELAY_MS = 15_000;

let env: Env;
try {
  env = loadEnv();
} catch (err) {
  console.error(`[server] ${err instanceof Error ? err.message : 'Invalid configuration'}`);
  process.exit(1);
}

const config = buildAppConfig(env);
const llm = config.ai.apiKey
  ? createGeminiClient({ apiKey: config.ai.apiKey, model: config.ai.model, timeoutMs: config.ai.timeoutMs })
  : null;
console.info(
  llm
    ? `[ai] Gemini configured (model: ${config.ai.model})`
    : '[ai] GEMINI_API_KEY not set — pitch-deck text extraction works, AI drafting is disabled',
);

const app = createApp(config, { llm });
let shuttingDown = false;

const server = app.listen(env.PORT, () => {
  console.info(
    `[server] Shark Tank Arena API listening on http://localhost:${String(env.PORT)} (${env.NODE_ENV})`,
  );
});

/**
 * The HTTP server starts even if MongoDB is unreachable: /api/health reports `database: "disconnected"`
 * and database routes return 503 until a retry succeeds. Nothing pretends to be connected.
 */
async function connectWithRetry(): Promise<void> {
  for (let attempt = 1; !shuttingDown; attempt++) {
    try {
      await connectDatabase(env.MONGODB_URI);
      console.info('[db] Connected to MongoDB');
      // Only report drops/recoveries once we have actually been connected.
      registerConnectionLogging();
      return;
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Unknown error';
      console.error(
        `[db] Attempt ${String(attempt)} failed: ${reason}. Retrying in ${String(RETRY_DELAY_MS / 1000)}s…`,
      );
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}

void connectWithRetry();

function shutdown(signal: string): void {
  console.info(`[server] ${signal} received, shutting down…`);
  shuttingDown = true;
  server.close(() => {
    void disconnectDatabase().finally(() => process.exit(0));
  });
}

process.on('SIGINT', () => {
  shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});

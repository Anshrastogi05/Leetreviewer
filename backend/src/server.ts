import app, { allowedOrigins } from "./app";
import config from "./config";
import { connectDB, disconnectDB } from "./config/db";
import { logError, logInfo } from "./utils/logger";

async function shutdown(signal: string): Promise<void> {
  logInfo(`${signal} received, shutting down gracefully.`);
  await disconnectDB();
  process.exit(0);
}

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

async function startServer(): Promise<void> {
  try {
    await connectDB();

    const server = app.listen(config.port, () => {
      logInfo(`Server running at http://localhost:${config.port}`);
      logInfo(`CORS origins: ${allowedOrigins.join(", ")}`);
      logInfo(`Environment: ${config.nodeEnv}`);
    });

    server.on("error", (error: NodeJS.ErrnoException) => {
      if (error?.code === "EADDRINUSE") {
        logError(
          `Port ${config.port} is already in use. Stop old backend process or change PORT in .env.local.`
        );
        process.exit(1);
      }
      logError(`Server listen error: ${error.message}`, error);
      process.exit(1);
    });
  } catch (error) {
    const err = error as Error;
    logError(`Failed to start backend: ${err.message}`, err);
    process.exit(1);
  }
}

void startServer();


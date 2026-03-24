const LOG_PREFIX = "[leetrev-backend]";

export function logInfo(message: string): void {
  console.log(`${LOG_PREFIX} ${message}`);
}

export function logWarn(message: string): void {
  console.warn(`${LOG_PREFIX} ${message}`);
}

export function logError(message: string, error?: unknown): void {
  console.error(`${LOG_PREFIX} ${message}`);
  if (error) {
    console.error(error);
  }
}


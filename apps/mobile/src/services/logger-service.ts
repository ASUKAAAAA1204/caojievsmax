import { insertAppLog, type AppLogLevel } from '@/storage/app-log-repository';

type LogContext = Record<string, unknown>;

function sanitizeValue(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeValue).slice(0, 20);
  }

  if (typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entryValue]) => [key, sanitizeValue(entryValue)])
    );
  }

  if (typeof value === 'string') {
    return value.length > 200 ? `${value.slice(0, 197)}...` : value;
  }

  return value;
}

function serializeContext(context: LogContext = {}): string {
  return JSON.stringify(sanitizeValue(context));
}

function writeConsole(level: AppLogLevel, event: string, message: string, context: LogContext): void {
  const payload = {
    event,
    message,
    context: sanitizeValue(context)
  };

  if (level === 'error') {
    console.error(payload);
    return;
  }

  if (level === 'warn') {
    console.warn(payload);
    return;
  }

  console.log(payload);
}

export async function logEvent(level: AppLogLevel, event: string, message: string, context: LogContext = {}): Promise<void> {
  const createdAt = new Date().toISOString();
  writeConsole(level, event, message, context);

  try {
    await insertAppLog({
      level,
      event,
      message,
      contextJson: serializeContext(context),
      createdAt
    });
  } catch (error) {
    console.warn({
      event: 'logger.write_failed',
      message: 'Failed to persist app log',
      context: {
        originalEvent: event,
        error: error instanceof Error ? error.message : 'unknown logger failure'
      }
    });
  }
}

export function logInfo(event: string, message: string, context?: LogContext): Promise<void> {
  return logEvent('info', event, message, context);
}

export function logWarn(event: string, message: string, context?: LogContext): Promise<void> {
  return logEvent('warn', event, message, context);
}

export function logError(event: string, message: string, context?: LogContext): Promise<void> {
  return logEvent('error', event, message, context);
}

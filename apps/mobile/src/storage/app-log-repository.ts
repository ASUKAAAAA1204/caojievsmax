import { getDatabase } from './database';

export type AppLogLevel = 'debug' | 'info' | 'warn' | 'error';

export type AppLogRecord = {
  id: string;
  level: AppLogLevel;
  event: string;
  message: string;
  contextJson: string;
  createdAt: string;
};

const MAX_LOG_ROWS = 500;

function createLogId(): string {
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function insertAppLog(input: {
  level: AppLogLevel;
  event: string;
  message: string;
  contextJson: string;
  createdAt: string;
}): Promise<void> {
  const db = await getDatabase();

  await db.runAsync(
    `INSERT INTO app_logs (
      id,
      level,
      event,
      message,
      context_json,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?)`,
    createLogId(),
    input.level,
    input.event,
    input.message,
    input.contextJson,
    input.createdAt
  );

  await db.runAsync(
    `DELETE FROM app_logs
     WHERE id IN (
       SELECT id
       FROM app_logs
       ORDER BY created_at DESC
       LIMIT -1 OFFSET ?
     )`,
    MAX_LOG_ROWS
  );
}

export async function listRecentAppLogs(limit = 100): Promise<AppLogRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    level: AppLogLevel;
    event: string;
    message: string;
    context_json: string;
    created_at: string;
  }>(
    `SELECT id, level, event, message, context_json, created_at
     FROM app_logs
     ORDER BY created_at DESC
     LIMIT ?`,
    limit
  );

  return rows.map((row) => ({
    id: row.id,
    level: row.level,
    event: row.event,
    message: row.message,
    contextJson: row.context_json,
    createdAt: row.created_at
  }));
}

export async function clearAppLogs(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM app_logs');
}

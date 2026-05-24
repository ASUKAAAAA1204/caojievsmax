import { clearAppLogs, listRecentAppLogs, type AppLogRecord } from '@/storage/app-log-repository';

export type ParsedAppLogRecord = AppLogRecord & {
  context: Record<string, unknown> | null;
};

function parseContextJson(contextJson: string): Record<string, unknown> | null {
  try {
    return JSON.parse(contextJson) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function getRecentAppLogs(limit = 100): Promise<ParsedAppLogRecord[]> {
  const rows = await listRecentAppLogs(limit);

  return rows.map((row) => ({
    ...row,
    context: parseContextJson(row.contextJson)
  }));
}

export async function deleteAllAppLogs(): Promise<void> {
  await clearAppLogs();
}

import { getDatabase } from './database';

export type ExportRecord = {
  id: string;
  recordId: string;
  type: 'html' | 'pdf' | 'png';
  fileUri: string;
  createdAt: string;
};

function createExportId(): string {
  return `export-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function saveExportRecord(input: Omit<ExportRecord, 'id' | 'createdAt'>): Promise<ExportRecord> {
  const db = await getDatabase();
  const record: ExportRecord = {
    id: createExportId(),
    recordId: input.recordId,
    type: input.type,
    fileUri: input.fileUri,
    createdAt: new Date().toISOString()
  };

  await db.runAsync(
    `INSERT INTO exports (
      id,
      record_id,
      type,
      file_uri,
      created_at
    ) VALUES (?, ?, ?, ?, ?)`,
    record.id,
    record.recordId,
    record.type,
    record.fileUri,
    record.createdAt
  );

  return record;
}

export async function listExportRecordsByRecordId(recordId: string): Promise<ExportRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    record_id: string;
    type: 'html' | 'pdf' | 'png';
    file_uri: string;
    created_at: string;
  }>(
    `SELECT id, record_id, type, file_uri, created_at
     FROM exports
     WHERE record_id = ?
     ORDER BY created_at DESC`,
    recordId
  );

  return rows.map((row) => ({
    id: row.id,
    recordId: row.record_id,
    type: row.type,
    fileUri: row.file_uri,
    createdAt: row.created_at
  }));
}

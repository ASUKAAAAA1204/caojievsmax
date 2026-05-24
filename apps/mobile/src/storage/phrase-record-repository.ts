import type { PhraseRecord, PhraseRecordListQuery } from '@/features/records/types';

import { getDatabase } from './database';
import { mapRowToPhraseRecord, serializePhraseRecord, type PhraseRecordRow } from './phrase-record-mapper';

async function list(query: PhraseRecordListQuery = {}): Promise<PhraseRecord[]> {
  const db = await getDatabase();
  const collectedOnly = query.collectedOnly ?? false;
  const search = query.search?.trim();
  const limit = query.limit ?? 100;
  const offset = query.offset ?? 0;

  if (search) {
    const like = `%${search}%`;
    const rows = await db.getAllAsync<PhraseRecordRow>(
      `SELECT *
       FROM phrase_records
       WHERE (? = 0 OR is_collected = 1)
         AND (
           center_chinese LIKE ?
           OR center_pinyin LIKE ?
           OR center_hint LIKE ?
         )
       ORDER BY updated_at DESC
       LIMIT ? OFFSET ?`,
      collectedOnly ? 1 : 0,
      like,
      like,
      like,
      limit,
      offset
    );

    return rows.map(mapRowToPhraseRecord);
  }

  const rows = await db.getAllAsync<PhraseRecordRow>(
    `SELECT *
     FROM phrase_records
     WHERE (? = 0 OR is_collected = 1)
     ORDER BY updated_at DESC
     LIMIT ? OFFSET ?`,
    collectedOnly ? 1 : 0,
    limit,
    offset
  );

  return rows.map(mapRowToPhraseRecord);
}

async function getById(recordId: string): Promise<PhraseRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<PhraseRecordRow>('SELECT * FROM phrase_records WHERE id = ?', recordId);
  return row ? mapRowToPhraseRecord(row) : null;
}

async function save(record: PhraseRecord): Promise<PhraseRecord> {
  const db = await getDatabase();
  const serialized = serializePhraseRecord(record);

  await db.runAsync(
    `INSERT INTO phrase_records (
      id,
      center_chinese,
      center_pinyin,
      center_hint,
      groups_json,
      is_collected,
      meta_json,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      center_chinese = excluded.center_chinese,
      center_pinyin = excluded.center_pinyin,
      center_hint = excluded.center_hint,
      groups_json = excluded.groups_json,
      is_collected = excluded.is_collected,
      meta_json = excluded.meta_json,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at`,
    serialized.id,
    serialized.centerChinese,
    serialized.centerPinyin,
    serialized.centerHint,
    serialized.groupsJson,
    serialized.isCollected,
    serialized.metaJson,
    serialized.createdAt,
    serialized.updatedAt
  );

  return record;
}

async function toggleCollect(recordId: string, nextValue: boolean): Promise<PhraseRecord> {
  const db = await getDatabase();
  const updatedAt = new Date().toISOString();
  const result = await db.runAsync(
    `UPDATE phrase_records
     SET is_collected = ?, updated_at = ?
     WHERE id = ?`,
    nextValue ? 1 : 0,
    updatedAt,
    recordId
  );

  if (result.changes === 0) {
    throw new Error('未找到要更新的记录');
  }

  const updatedRecord = await getById(recordId);

  if (!updatedRecord) {
    throw new Error('记录更新成功但读取失败');
  }

  return updatedRecord;
}

export const phraseRecordRepository = {
  getById,
  list,
  save,
  toggleCollect
};

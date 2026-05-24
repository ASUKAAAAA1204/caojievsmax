import { getDatabase } from './database';

export type SavedWordRecord = {
  itemId: string;
  itemType: 'word' | 'phrase' | 'subtheme';
  wordId: string;
  wordText: string;
  title: string;
  phonetic: string;
  meaning: string;
  sourceRecordId: string;
  sourceGroupId: string;
  sourceItemId: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

export type LearningProgressRecord = {
  itemId: string;
  itemType: 'word' | 'phrase' | 'subtheme';
  wordId: string;
  state: string;
  dueAt: string;
  lastReviewedAt: string;
  reviewCount: number;
  lapseCount: number;
  intervalDays: number;
  easeFactor: number;
  createdAt: string;
  updatedAt: string;
};

export type ReviewEventRecord = {
  id: string;
  itemId: string;
  itemType: 'word' | 'phrase' | 'subtheme';
  wordId: string;
  rating: string;
  previousState: string;
  nextState: string;
  intervalDays: number;
  dueAt: string;
  createdAt: string;
};

type SavedWordRow = {
  word_id: string;
  item_type: 'word' | 'phrase' | 'subtheme';
  word_text: string;
  title: string;
  phonetic: string;
  meaning: string;
  source_record_id: string;
  source_group_id: string;
  source_item_id: string;
  tags_json: string;
  created_at: string;
  updated_at: string;
};

type LearningProgressRow = {
  word_id: string;
  item_type: 'word' | 'phrase' | 'subtheme';
  state: string;
  due_at: string;
  last_reviewed_at: string;
  review_count: number;
  lapse_count: number;
  interval_days: number;
  ease_factor: number;
  created_at: string;
  updated_at: string;
};

type ReviewEventRow = {
  id: string;
  word_id: string;
  item_type: 'word' | 'phrase' | 'subtheme';
  rating: string;
  previous_state: string;
  next_state: string;
  interval_days: number;
  due_at: string;
  created_at: string;
};

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseTags(raw: string): string[] {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function mapSavedWordRow(row: SavedWordRow): SavedWordRecord {
  return {
    itemId: row.word_id,
    itemType: row.item_type || 'word',
    wordId: row.word_id,
    wordText: row.word_text,
    title: row.title || row.word_text,
    phonetic: row.phonetic,
    meaning: row.meaning,
    sourceRecordId: row.source_record_id,
    sourceGroupId: row.source_group_id,
    sourceItemId: row.source_item_id,
    tags: parseTags(row.tags_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapProgressRow(row: LearningProgressRow): LearningProgressRecord {
  return {
    itemId: row.word_id,
    itemType: row.item_type || 'word',
    wordId: row.word_id,
    state: row.state,
    dueAt: row.due_at,
    lastReviewedAt: row.last_reviewed_at,
    reviewCount: row.review_count,
    lapseCount: row.lapse_count,
    intervalDays: row.interval_days,
    easeFactor: row.ease_factor,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function mapReviewEventRow(row: ReviewEventRow): ReviewEventRecord {
  return {
    id: row.id,
    itemId: row.word_id,
    itemType: row.item_type || 'word',
    wordId: row.word_id,
    rating: row.rating,
    previousState: row.previous_state,
    nextState: row.next_state,
    intervalDays: row.interval_days,
    dueAt: row.due_at,
    createdAt: row.created_at
  };
}

export async function saveWord(input: {
  itemId?: string;
  itemType?: 'word' | 'phrase' | 'subtheme';
  wordId: string;
  wordText: string;
  title?: string;
  phonetic?: string;
  meaning?: string;
  sourceRecordId?: string;
  sourceGroupId?: string;
  sourceItemId?: string;
  tags?: string[];
}): Promise<SavedWordRecord> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const itemId = input.itemId ?? input.wordId;
  const existing = await getSavedWord(itemId);
  const record: SavedWordRecord = {
    itemId,
    itemType: input.itemType ?? existing?.itemType ?? 'word',
    wordId: itemId,
    wordText: input.wordText,
    title: input.title ?? input.wordText,
    phonetic: input.phonetic ?? existing?.phonetic ?? '',
    meaning: input.meaning ?? existing?.meaning ?? '',
    sourceRecordId: input.sourceRecordId ?? existing?.sourceRecordId ?? '',
    sourceGroupId: input.sourceGroupId ?? existing?.sourceGroupId ?? '',
    sourceItemId: input.sourceItemId ?? existing?.sourceItemId ?? '',
    tags: input.tags ?? existing?.tags ?? [],
    createdAt: existing?.createdAt ?? now,
    updatedAt: now
  };

  await db.runAsync(
    `INSERT INTO saved_words (
      word_id,
      item_type,
      word_text,
      title,
      phonetic,
      meaning,
      source_record_id,
      source_group_id,
      source_item_id,
      tags_json,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(word_id) DO UPDATE SET
      item_type = excluded.item_type,
      word_text = excluded.word_text,
      title = excluded.title,
      phonetic = excluded.phonetic,
      meaning = excluded.meaning,
      source_record_id = excluded.source_record_id,
      source_group_id = excluded.source_group_id,
      source_item_id = excluded.source_item_id,
      tags_json = excluded.tags_json,
      updated_at = excluded.updated_at`,
    record.wordId,
    record.itemType,
    record.wordText,
    record.title,
    record.phonetic,
    record.meaning,
    record.sourceRecordId,
    record.sourceGroupId,
    record.sourceItemId,
    JSON.stringify(record.tags),
    record.createdAt,
    record.updatedAt
  );

  return record;
}

export async function getSavedWord(wordId: string): Promise<SavedWordRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<SavedWordRow>('SELECT * FROM saved_words WHERE word_id = ?', wordId);
  return row ? mapSavedWordRow(row) : null;
}

export async function listSavedWords(limit = 100): Promise<SavedWordRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<SavedWordRow>(
    `SELECT *
     FROM saved_words
     ORDER BY updated_at DESC
     LIMIT ?`,
    limit
  );
  return rows.map(mapSavedWordRow);
}

export async function saveProgress(progress: LearningProgressRecord): Promise<LearningProgressRecord> {
  const db = await getDatabase();

  await db.runAsync(
    `INSERT INTO word_progress (
      word_id,
      item_type,
      state,
      due_at,
      last_reviewed_at,
      review_count,
      lapse_count,
      interval_days,
      ease_factor,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(word_id) DO UPDATE SET
      item_type = excluded.item_type,
      state = excluded.state,
      due_at = excluded.due_at,
      last_reviewed_at = excluded.last_reviewed_at,
      review_count = excluded.review_count,
      lapse_count = excluded.lapse_count,
      interval_days = excluded.interval_days,
      ease_factor = excluded.ease_factor,
      updated_at = excluded.updated_at`,
    progress.wordId,
    progress.itemType,
    progress.state,
    progress.dueAt,
    progress.lastReviewedAt,
    progress.reviewCount,
    progress.lapseCount,
    progress.intervalDays,
    progress.easeFactor,
    progress.createdAt,
    progress.updatedAt
  );

  return progress;
}

export async function getProgress(wordId: string): Promise<LearningProgressRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<LearningProgressRow>('SELECT * FROM word_progress WHERE word_id = ?', wordId);
  return row ? mapProgressRow(row) : null;
}

export async function listProgress(): Promise<LearningProgressRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<LearningProgressRow>(
    `SELECT *
     FROM word_progress
     ORDER BY due_at ASC`
  );
  return rows.map(mapProgressRow);
}

export async function listDueProgress(nowIso = new Date().toISOString(), limit = 100): Promise<LearningProgressRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<LearningProgressRow>(
    `SELECT *
     FROM word_progress
     WHERE state NOT IN ('mastered', 'suspended')
       AND due_at <= ?
     ORDER BY due_at ASC
     LIMIT ?`,
    nowIso,
    limit
  );
  return rows.map(mapProgressRow);
}

export async function insertReviewEvent(input: Omit<ReviewEventRecord, 'id' | 'createdAt'>): Promise<ReviewEventRecord> {
  const db = await getDatabase();
  const event: ReviewEventRecord = {
    ...input,
    id: createId('review'),
    createdAt: new Date().toISOString()
  };

  await db.runAsync(
    `INSERT INTO review_events (
      id,
      word_id,
      item_type,
      rating,
      previous_state,
      next_state,
      interval_days,
      due_at,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    event.id,
    event.wordId,
    event.itemType,
    event.rating,
    event.previousState,
    event.nextState,
    event.intervalDays,
    event.dueAt,
    event.createdAt
  );

  return event;
}

export async function listReviewEvents(wordId: string, limit = 50): Promise<ReviewEventRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ReviewEventRow>(
    `SELECT *
     FROM review_events
     WHERE word_id = ?
     ORDER BY created_at DESC
     LIMIT ?`,
    wordId,
    limit
  );
  return rows.map(mapReviewEventRow);
}

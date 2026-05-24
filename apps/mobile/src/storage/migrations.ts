import type { SQLiteDatabase } from 'expo-sqlite';

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS phrase_records (
      id TEXT PRIMARY KEY NOT NULL,
      center_chinese TEXT NOT NULL,
      center_pinyin TEXT NOT NULL,
      center_hint TEXT NOT NULL,
      groups_json TEXT NOT NULL,
      is_collected INTEGER NOT NULL DEFAULT 0,
      meta_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mindmap_drafts (
      record_id TEXT PRIMARY KEY NOT NULL,
      template_id TEXT NOT NULL,
      draft_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exports (
      id TEXT PRIMARY KEY NOT NULL,
      record_id TEXT NOT NULL,
      type TEXT NOT NULL,
      file_uri TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_logs (
      id TEXT PRIMARY KEY NOT NULL,
      level TEXT NOT NULL,
      event TEXT NOT NULL,
      message TEXT NOT NULL,
      context_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS saved_words (
      word_id TEXT PRIMARY KEY NOT NULL,
      item_type TEXT NOT NULL DEFAULT 'word',
      word_text TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      phonetic TEXT NOT NULL DEFAULT '',
      meaning TEXT NOT NULL DEFAULT '',
      source_record_id TEXT NOT NULL DEFAULT '',
      source_group_id TEXT NOT NULL DEFAULT '',
      source_item_id TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS word_progress (
      word_id TEXT PRIMARY KEY NOT NULL,
      item_type TEXT NOT NULL DEFAULT 'word',
      state TEXT NOT NULL,
      due_at TEXT NOT NULL,
      last_reviewed_at TEXT NOT NULL DEFAULT '',
      review_count INTEGER NOT NULL DEFAULT 0,
      lapse_count INTEGER NOT NULL DEFAULT 0,
      interval_days INTEGER NOT NULL DEFAULT 0,
      ease_factor REAL NOT NULL DEFAULT 2.5,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS review_events (
      id TEXT PRIMARY KEY NOT NULL,
      word_id TEXT NOT NULL,
      item_type TEXT NOT NULL DEFAULT 'word',
      rating TEXT NOT NULL,
      previous_state TEXT NOT NULL,
      next_state TEXT NOT NULL,
      interval_days INTEGER NOT NULL DEFAULT 0,
      due_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_phrase_records_updated_at
      ON phrase_records(updated_at DESC);

    CREATE INDEX IF NOT EXISTS idx_phrase_records_collected_updated
      ON phrase_records(is_collected, updated_at DESC);

    CREATE INDEX IF NOT EXISTS idx_app_logs_created_at
      ON app_logs(created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_saved_words_updated_at
      ON saved_words(updated_at DESC);

    CREATE INDEX IF NOT EXISTS idx_word_progress_due
      ON word_progress(state, due_at ASC);

    CREATE INDEX IF NOT EXISTS idx_review_events_word_created
      ON review_events(word_id, created_at DESC);
  `);

  await addColumnIfMissing(db, 'saved_words', 'item_type', "TEXT NOT NULL DEFAULT 'word'");
  await addColumnIfMissing(db, 'saved_words', 'title', "TEXT NOT NULL DEFAULT ''");
  await addColumnIfMissing(db, 'word_progress', 'item_type', "TEXT NOT NULL DEFAULT 'word'");
  await addColumnIfMissing(db, 'review_events', 'item_type', "TEXT NOT NULL DEFAULT 'word'");
}

async function addColumnIfMissing(
  db: SQLiteDatabase,
  tableName: string,
  columnName: string,
  definition: string
): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${tableName})`);
  const hasColumn = columns.some((column) => column.name === columnName);

  if (!hasColumn) {
    await db.execAsync(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }
}

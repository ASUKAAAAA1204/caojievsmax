import type { MindmapDraft } from '@/features/mindmap/types';

import { getDatabase } from './database';

type MindmapDraftRow = {
  record_id: string;
  template_id: string;
  draft_json: string;
  updated_at: string;
};

function mapRowToDraft(row: MindmapDraftRow): MindmapDraft | null {
  try {
    const parsed = JSON.parse(row.draft_json) as MindmapDraft;
    return {
      ...parsed,
      recordId: row.record_id,
      templateId: parsed.templateId,
      updatedAt: row.updated_at
    };
  } catch {
    return null;
  }
}

async function getByRecordId(recordId: string): Promise<MindmapDraft | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<MindmapDraftRow>(
    'SELECT * FROM mindmap_drafts WHERE record_id = ?',
    recordId
  );

  return row ? mapRowToDraft(row) : null;
}

async function save(draft: MindmapDraft): Promise<MindmapDraft> {
  const db = await getDatabase();
  const updatedAt = draft.updatedAt || new Date().toISOString();

  await db.runAsync(
    `INSERT INTO mindmap_drafts (
      record_id,
      template_id,
      draft_json,
      updated_at
    ) VALUES (?, ?, ?, ?)
    ON CONFLICT(record_id) DO UPDATE SET
      template_id = excluded.template_id,
      draft_json = excluded.draft_json,
      updated_at = excluded.updated_at`,
    draft.recordId,
    draft.templateId,
    JSON.stringify({
      ...draft,
      updatedAt
    }),
    updatedAt
  );

  return {
    ...draft,
    updatedAt
  };
}

export const mindmapDraftRepository = {
  getByRecordId,
  save
};

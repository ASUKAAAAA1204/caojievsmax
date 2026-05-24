import type { PhraseGroup, PhraseRecord, PhraseRecordMeta } from '@/features/records/types';

export type PhraseRecordRow = {
  id: string;
  center_chinese: string;
  center_pinyin: string;
  center_hint: string;
  groups_json: string;
  is_collected: number;
  meta_json: string;
  created_at: string;
  updated_at: string;
};

type SerializedPhraseRecord = {
  id: string;
  centerChinese: string;
  centerPinyin: string;
  centerHint: string;
  groupsJson: string;
  isCollected: number;
  metaJson: string;
  createdAt: string;
  updatedAt: string;
};

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapRowToPhraseRecord(row: PhraseRecordRow): PhraseRecord {
  return {
    id: row.id,
    center: {
      chinese: row.center_chinese,
      pinyin: row.center_pinyin,
      hint: row.center_hint
    },
    groups: parseJson<PhraseGroup[]>(row.groups_json, []),
    isCollected: Boolean(row.is_collected),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    meta: parseJson<PhraseRecordMeta>(row.meta_json, {
      sourceMode: 'unknown',
      matchedTheme: '',
      dictUsed: false
    })
  };
}

export function serializePhraseRecord(record: PhraseRecord): SerializedPhraseRecord {
  return {
    id: record.id,
    centerChinese: record.center.chinese,
    centerPinyin: record.center.pinyin,
    centerHint: record.center.hint,
    groupsJson: JSON.stringify(record.groups),
    isCollected: record.isCollected ? 1 : 0,
    metaJson: JSON.stringify(record.meta),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
}

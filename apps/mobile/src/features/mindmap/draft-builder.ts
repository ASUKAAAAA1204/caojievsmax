import type { PhraseRecord } from '@/features/records/types';

import { buildMindmapContentVersion, type MindmapDraft, type MindmapTemplateId } from './types';

export function createMindmapDraftFromRecord(
  record: PhraseRecord,
  templateId: MindmapTemplateId = 'classic-tree'
): MindmapDraft {
  return {
    recordId: record.id,
    templateId,
    rootTitle: record.center.chinese,
    rootSubtitle: record.center.pinyin,
    rootHint: record.center.hint,
    groups: record.groups.map((group) => ({
      id: group.id,
      title: group.title,
      items: group.items.map((item) => ({
        id: item.id,
        text: item.text,
        pinyin: item.pinyin,
        note: item.note
      }))
    })),
    contentVersion: buildMindmapContentVersion(record),
    updatedAt: new Date().toISOString()
  };
}

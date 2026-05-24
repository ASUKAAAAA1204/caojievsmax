import type { PhraseRecord } from '@/features/records/types';

export type MindmapTemplateId = 'classic-tree' | 'colorful-branch' | 'minimal-mono' | 'academic-pro';

export type MindmapWordNode = {
  id: string;
  text: string;
  pinyin?: string;
  note: string;
};

export type MindmapGroupNode = {
  id: string;
  title: string;
  items: MindmapWordNode[];
};

export type MindmapDraft = {
  recordId: string;
  templateId: MindmapTemplateId;
  rootTitle: string;
  rootSubtitle: string;
  rootHint: string;
  groups: MindmapGroupNode[];
  contentVersion: string;
  updatedAt: string;
};

export type MindmapTemplate = {
  id: MindmapTemplateId;
  label: string;
  description: string;
  background: string;
  rootFill: string;
  groupBorder: string;
  chipFill: string;
  accent: string;
};

export function buildMindmapContentVersion(record: PhraseRecord): string {
  return JSON.stringify({
    center: record.center,
    groups: record.groups
  });
}

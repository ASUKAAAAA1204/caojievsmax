export type PhraseRecordMeta = {
  sourceMode: string;
  matchedTheme: string;
  dictUsed: boolean;
  exactMatch?: boolean;
};

export type PhraseCenter = {
  chinese: string;
  pinyin: string;
  hint: string;
};

export type PhraseItem = {
  id: string;
  text: string;
  pinyin?: string;
  meaning?: string;
  note: string;
  level?: 'common' | 'cet4' | 'cet6' | 'advanced';
  relation?: 'exact' | 'theme' | 'semantic' | 'subtheme' | 'fallback';
  synonyms?: string[];
  antonyms?: string[];
  expressions?: string[];
};

export type PhraseSubTheme = {
  id: string;
  title: string;
  reason: string;
  words: PhraseItem[];
  phrases: PhraseItem[];
  qualityScore?: number;
};

export type PhraseGroup = {
  id: string;
  title: string;
  items: PhraseItem[];
  subThemes?: PhraseSubTheme[];
};

export type PhraseRecord = {
  id: string;
  center: PhraseCenter;
  groups: PhraseGroup[];
  isCollected: boolean;
  createdAt: string;
  updatedAt: string;
  meta: PhraseRecordMeta;
};

export type PhraseRecordListQuery = {
  collectedOnly?: boolean;
  search?: string;
  limit?: number;
  offset?: number;
};

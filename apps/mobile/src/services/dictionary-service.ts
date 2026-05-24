import offlineLexicon from '@/features/records/offline-lexicon.generated.json';

const domain = require('@wxwordtool/domain');

export type OfflineDictionaryWord = {
  word: string;
  pinyin: string;
  gloss: string;
  rank: number | null;
  score: number;
  tags: string[];
  category: string;
  tokens?: string[];
};

export type OfflineDictionaryPhrase = {
  phrase: string;
  chinese: string;
  relatedTo: string[];
  example: string;
  source?: string;
};

export type DictionarySourceSummary = {
  version: string;
  generatedAt: string;
  wordCount: number;
  phraseCount: number;
  themeCount: number;
  sourceSummary: Record<string, number>;
  hasSearchIndex?: boolean;
};

type DictionaryCore = {
  normalizeDictionaryQuery(value: string): string;
  lookupDictionaryEntry(query: string): OfflineDictionaryWord | null;
  lookupDictionaryEntries(query: string): OfflineDictionaryWord[];
  searchDictionaryEntries(query: string, options?: { limit?: number }): OfflineDictionaryWord[];
  lookupPhrasesByQuery(query: string, options?: { limit?: number }): OfflineDictionaryPhrase[];
  getDictionarySourceSummary(): DictionarySourceSummary;
};

const dictionaryCore = domain.dictionary.createDictionaryService(offlineLexicon) as DictionaryCore;
const phraseCompactIndex = new Map<string, OfflineDictionaryPhrase>();

function compactPhraseKey(value: string): string {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

(offlineLexicon.phrases as OfflineDictionaryPhrase[]).forEach((phrase) => {
  const key = compactPhraseKey(phrase.phrase);
  if (key && !phraseCompactIndex.has(key)) {
    phraseCompactIndex.set(key, phrase);
  }
});

export function normalizeDictionaryQuery(value: string): string {
  return dictionaryCore.normalizeDictionaryQuery(value);
}

export function lookupDictionaryEntry(query: string): OfflineDictionaryWord | null {
  return dictionaryCore.lookupDictionaryEntry(query);
}

export function lookupDictionaryEntries(query: string): OfflineDictionaryWord[] {
  return dictionaryCore.lookupDictionaryEntries(query);
}

export function searchDictionaryEntries(query: string, options?: { limit?: number }): OfflineDictionaryWord[] {
  return dictionaryCore.searchDictionaryEntries(query, options);
}

export function lookupPhrasesByQuery(query: string, options?: { limit?: number }): OfflineDictionaryPhrase[] {
  return dictionaryCore.lookupPhrasesByQuery(query, options);
}

export function findPhraseByCompactText(query: string): OfflineDictionaryPhrase | null {
  const key = compactPhraseKey(query);
  return phraseCompactIndex.get(key) || null;
}

export function getDictionarySourceSummary(): DictionarySourceSummary {
  return dictionaryCore.getDictionarySourceSummary();
}

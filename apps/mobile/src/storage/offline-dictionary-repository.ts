import offlineLexicon from '@/features/records/offline-lexicon.generated.json';

export type OfflineLexiconWord = (typeof offlineLexicon.words)[number];
export type OfflineLexiconPhrase = (typeof offlineLexicon.phrases)[number];

export type ThemeHint = {
  anchor: string;
  category: string;
};

export type SubThemeLexiconItem = {
  text: string;
  level: 'cet6';
  relation: 'subtheme';
};

export type SubThemeLexiconGroup = {
  title: string;
  reason: string;
  words: SubThemeLexiconItem[];
  phrases: SubThemeLexiconItem[];
};

export type SubThemeLexiconPlan = {
  theme: string;
  category: string;
  subThemes: SubThemeLexiconGroup[];
};

const offlineLookup = offlineLexicon.lookup as Record<string, number[]>;
const offlineThemeHints = offlineLexicon.themeHints as Record<string, ThemeHint>;
const offlineCategorySupplementGroups = offlineLexicon.categorySupplementGroups as Record<string, string[][]>;
const offlinePhrases = offlineLexicon.phrases as OfflineLexiconPhrase[];
const offlineSubThemeSupplements = (
  offlineLexicon as { subThemeSupplements?: Record<string, SubThemeLexiconPlan> }
).subThemeSupplements || {};

export function lookupOfflineWords(token: string): OfflineLexiconWord[] {
  const indexes = offlineLookup[token] || [];
  return indexes.map((index: number) => offlineLexicon.words[index]).filter(Boolean);
}

export function getOfflineThemeHint(query: string): ThemeHint | null {
  return offlineThemeHints[query] || null;
}

export function getOfflineCategorySupplementGroups(category: string): string[][] {
  return offlineCategorySupplementGroups[category] || [];
}

export function listOfflinePhrases(): OfflineLexiconPhrase[] {
  return offlinePhrases;
}

export function getOfflineSubThemePlan(query: string, fallbackAnchor = ''): SubThemeLexiconPlan | null {
  return offlineSubThemeSupplements[query] || (fallbackAnchor ? offlineSubThemeSupplements[fallbackAnchor] : undefined) || null;
}

export function getOfflineDictionaryStats(): {
  wordCount: number;
  phraseCount: number;
  themeCount: number;
} {
  return {
    wordCount: offlineLexicon.stats.wordCount,
    phraseCount: offlineLexicon.stats.phraseCount,
    themeCount: offlineLexicon.stats.themeCount
  };
}

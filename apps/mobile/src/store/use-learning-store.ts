import { create } from 'zustand';

import {
  addItemToLearning,
  getLearningDashboard,
  resumeLearningItem,
  reviewLearningItem,
  setLearningItemMastered,
  suspendLearningItem,
  type LearningRating,
  type LearningItemType,
  type SaveWordInput
} from '@/services/learning-service';
import type { LearningProgressRecord, SavedWordRecord } from '@/storage/learning-progress-repository';

type LearningSummary = {
  total: number;
  due: number;
  newCount: number;
  learningCount: number;
  reviewCount: number;
  masteredCount: number;
  suspendedCount: number;
  typeCounts: Record<LearningItemType, number>;
};

type LearningStore = {
  words: SavedWordRecord[];
  progressItems: LearningProgressRecord[];
  dueItems: LearningProgressRecord[];
  summary: LearningSummary;
  isLoading: boolean;
  error: string | null;
  loadDashboard: () => Promise<void>;
  addWord: (input: SaveWordInput) => Promise<void>;
  review: (wordId: string, rating: LearningRating) => Promise<void>;
  markMastered: (wordId: string) => Promise<void>;
  suspend: (wordId: string) => Promise<void>;
  resume: (wordId: string) => Promise<void>;
};

const emptySummary: LearningSummary = {
  total: 0,
  due: 0,
  newCount: 0,
  learningCount: 0,
  reviewCount: 0,
  masteredCount: 0,
  suspendedCount: 0,
  typeCounts: {
    word: 0,
    phrase: 0,
    subtheme: 0
  }
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export const useLearningStore = create<LearningStore>((set, get) => ({
  words: [],
  progressItems: [],
  dueItems: [],
  summary: emptySummary,
  isLoading: false,
  error: null,
  loadDashboard: async () => {
    set({ isLoading: true, error: null });

    try {
      const dashboard = await getLearningDashboard();
      set({
        words: dashboard.words,
        progressItems: dashboard.progressItems,
        dueItems: dashboard.dueItems,
        summary: dashboard.summary,
        isLoading: false
      });
    } catch (error) {
      set({
        isLoading: false,
        error: getErrorMessage(error, 'Failed to load learning dashboard')
      });
    }
  },
  addWord: async (input: SaveWordInput) => {
    await addItemToLearning(input);
    await get().loadDashboard();
  },
  review: async (wordId: string, rating: LearningRating) => {
    await reviewLearningItem(wordId, rating);
    await get().loadDashboard();
  },
  markMastered: async (wordId: string) => {
    await setLearningItemMastered(wordId);
    await get().loadDashboard();
  },
  suspend: async (wordId: string) => {
    await suspendLearningItem(wordId);
    await get().loadDashboard();
  },
  resume: async (wordId: string) => {
    await resumeLearningItem(wordId);
    await get().loadDashboard();
  }
}));

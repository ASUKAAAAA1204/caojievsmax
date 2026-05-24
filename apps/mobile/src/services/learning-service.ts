import { logError, logInfo } from '@/services/logger-service';
import {
  getProgress,
  insertReviewEvent,
  listDueProgress,
  listProgress,
  listSavedWords,
  saveProgress,
  saveWord,
  type LearningProgressRecord,
  type SavedWordRecord
} from '@/storage/learning-progress-repository';

const domain = require('@wxwordtool/domain');
const {
  createLearningProgress,
  markMastered,
  resumeProgress,
  scheduleReview,
  summarizeLearningProgress,
  suspendProgress
} = domain.learning;

export type LearningRating = 'again' | 'hard' | 'good' | 'easy';
export type LearningItemType = 'word' | 'phrase' | 'subtheme';

export type SaveWordInput = {
  itemId?: string;
  itemType?: LearningItemType;
  wordId: string;
  wordText: string;
  title?: string;
  phonetic?: string;
  meaning?: string;
  sourceRecordId?: string;
  sourceGroupId?: string;
  sourceItemId?: string;
  tags?: string[];
};

export type KnownLearningItem = {
  itemId: string;
  isAdded: boolean;
  isMastered: boolean;
  isSuspended: boolean;
  state: string;
  itemType?: LearningItemType;
};

export async function addItemToLearning(input: SaveWordInput): Promise<{
  word: SavedWordRecord;
  progress: LearningProgressRecord;
}> {
  try {
    const itemId = input.itemId ?? input.wordId;
    const word = await saveWord(input);
    const existingProgress = await getProgress(itemId);
    const progress = existingProgress ?? createLearningProgress({
      itemId,
      itemType: input.itemType ?? 'word'
    });
    const savedProgress = await saveProgress(progress);

    await logInfo('learning.word.added', 'Added word to learning queue', {
      itemId,
      itemType: savedProgress.itemType,
      wordText: input.wordText,
      existingProgress: Boolean(existingProgress)
    });

    return {
      word,
      progress: savedProgress
    };
  } catch (error) {
    await logError('learning.word.add_failed', 'Failed to add word to learning queue', {
      wordId: input.itemId ?? input.wordId,
      error: error instanceof Error ? error.message : 'unknown learning add failure'
    });
    throw error;
  }
}

export function addWordToLearning(input: SaveWordInput): Promise<{
  word: SavedWordRecord;
  progress: LearningProgressRecord;
}> {
  return addItemToLearning(input);
}

export async function reviewLearningItem(itemId: string, rating: LearningRating): Promise<LearningProgressRecord> {
  try {
    const existingProgress = (await getProgress(itemId)) ?? createLearningProgress(itemId);
    const nextProgress = scheduleReview(existingProgress, rating);
    const savedProgress = await saveProgress(nextProgress);

    await insertReviewEvent({
      itemId: savedProgress.itemId,
      itemType: savedProgress.itemType,
      wordId: itemId,
      rating,
      previousState: existingProgress.state,
      nextState: savedProgress.state,
      intervalDays: savedProgress.intervalDays,
      dueAt: savedProgress.dueAt
    });

    await logInfo('learning.word.reviewed', 'Reviewed word and updated schedule', {
      itemId,
      itemType: savedProgress.itemType,
      rating,
      nextState: savedProgress.state,
      dueAt: savedProgress.dueAt
    });

    return savedProgress;
  } catch (error) {
    await logError('learning.word.review_failed', 'Failed to review word', {
      itemId,
      rating,
      error: error instanceof Error ? error.message : 'unknown learning review failure'
    });
    throw error;
  }
}

export function reviewWord(wordId: string, rating: LearningRating): Promise<LearningProgressRecord> {
  return reviewLearningItem(wordId, rating);
}

export async function setLearningItemMastered(itemId: string): Promise<LearningProgressRecord> {
  const progress = (await getProgress(itemId)) ?? createLearningProgress(itemId);
  return saveProgress(markMastered(progress));
}

export function setWordMastered(wordId: string): Promise<LearningProgressRecord> {
  return setLearningItemMastered(wordId);
}

export async function suspendLearningItem(itemId: string): Promise<LearningProgressRecord> {
  const progress = (await getProgress(itemId)) ?? createLearningProgress(itemId);
  return saveProgress(suspendProgress(progress));
}

export function suspendWordLearning(wordId: string): Promise<LearningProgressRecord> {
  return suspendLearningItem(wordId);
}

export async function resumeLearningItem(itemId: string): Promise<LearningProgressRecord> {
  const progress = (await getProgress(itemId)) ?? createLearningProgress(itemId);
  return saveProgress(resumeProgress(progress));
}

export function resumeWordLearning(wordId: string): Promise<LearningProgressRecord> {
  return resumeLearningItem(wordId);
}

export async function getLearningDashboard(): Promise<{
  words: SavedWordRecord[];
  progressItems: LearningProgressRecord[];
  dueItems: LearningProgressRecord[];
  summary: {
    total: number;
    due: number;
    newCount: number;
    learningCount: number;
    reviewCount: number;
    masteredCount: number;
    suspendedCount: number;
    typeCounts: Record<LearningItemType, number>;
  };
}> {
  const [words, progressItems, dueItems] = await Promise.all([
    listSavedWords(100),
    listProgress(),
    listDueProgress()
  ]);

  return {
    words,
    progressItems,
    dueItems,
    summary: summarizeLearningProgress(progressItems)
  };
}

export async function findKnownLearningItemsByIds(itemIds: string[]): Promise<Record<string, KnownLearningItem>> {
  const uniqueIds = Array.from(new Set(itemIds.filter(Boolean)));
  const [words, progressItems] = await Promise.all([listSavedWords(1000), listProgress()]);
  const savedById = new Map(words.map((word) => [word.itemId, word]));
  const progressById = new Map(progressItems.map((progress) => [progress.itemId, progress]));

  return Object.fromEntries(
    uniqueIds.map((itemId) => {
      const saved = savedById.get(itemId);
      const progress = progressById.get(itemId);
      const state = progress?.state || 'unknown';

      return [
        itemId,
        {
          itemId,
          isAdded: Boolean(saved || progress),
          isMastered: state === 'mastered',
          isSuspended: state === 'suspended',
          state,
          itemType: saved?.itemType || progress?.itemType
        }
      ];
    })
  );
}

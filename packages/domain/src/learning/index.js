const REVIEW_RATINGS = Object.freeze({
  AGAIN: 'again',
  HARD: 'hard',
  GOOD: 'good',
  EASY: 'easy'
});

const LEARNING_STATES = Object.freeze({
  NEW: 'new',
  LEARNING: 'learning',
  REVIEW: 'review',
  MASTERED: 'mastered',
  SUSPENDED: 'suspended'
});

const LEARNING_ITEM_TYPES = Object.freeze({
  WORD: 'word',
  PHRASE: 'phrase',
  SUBTHEME: 'subtheme'
});

const DEFAULT_EASE_FACTOR = 2.5;
const MIN_EASE_FACTOR = 1.3;

function toDate(value, fallback = new Date()) {
  if (!value) {
    return new Date(fallback);
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(fallback) : date;
}

function toIsoString(value, fallback = new Date()) {
  return toDate(value, fallback).toISOString();
}

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function addDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function clampEaseFactor(value) {
  return Math.max(MIN_EASE_FACTOR, Number(value) || DEFAULT_EASE_FACTOR);
}

function normalizeLearningItem(item = {}) {
  if (typeof item === 'string') {
    return {
      itemId: item,
      wordId: item,
      itemType: LEARNING_ITEM_TYPES.WORD,
      title: item,
      phonetic: '',
      meaning: '',
      tags: [],
      source: {}
    };
  }

  const itemId = item.itemId || item.wordId || item.word || item.id || '';
  const itemType = Object.values(LEARNING_ITEM_TYPES).includes(item.itemType || item.type)
    ? item.itemType || item.type
    : LEARNING_ITEM_TYPES.WORD;

  return {
    itemId,
    wordId: itemId,
    itemType,
    title: item.title || item.wordText || item.text || item.word || itemId,
    phonetic: item.phonetic || item.pinyin || '',
    meaning: item.meaning || item.note || item.gloss || '',
    tags: Array.isArray(item.tags) ? item.tags.filter((tag) => typeof tag === 'string') : [],
    source: {
      recordId: item.sourceRecordId || item.recordId || '',
      groupId: item.sourceGroupId || item.groupId || '',
      itemId: item.sourceItemId || item.sourcePhraseItemId || ''
    }
  };
}

function normalizeLearningProgress(progress = {}) {
  const now = new Date();
  const item = normalizeLearningItem(progress);

  return {
    itemId: item.itemId,
    wordId: item.itemId,
    itemType: item.itemType,
    state: Object.values(LEARNING_STATES).includes(progress.state)
      ? progress.state
      : LEARNING_STATES.NEW,
    dueAt: toIsoString(progress.dueAt, now),
    lastReviewedAt: progress.lastReviewedAt ? toIsoString(progress.lastReviewedAt, now) : '',
    reviewCount: Math.max(0, Number(progress.reviewCount) || 0),
    lapseCount: Math.max(0, Number(progress.lapseCount) || 0),
    intervalDays: Math.max(0, Number(progress.intervalDays) || 0),
    easeFactor: clampEaseFactor(progress.easeFactor),
    createdAt: toIsoString(progress.createdAt, now),
    updatedAt: toIsoString(progress.updatedAt, now)
  };
}

function createLearningProgress(itemInput, nowValue = new Date()) {
  const now = toDate(nowValue);
  const item = normalizeLearningItem(itemInput);

  return normalizeLearningProgress({
    itemId: item.itemId,
    wordId: item.itemId,
    itemType: item.itemType,
    state: LEARNING_STATES.NEW,
    dueAt: now.toISOString(),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  });
}

function scheduleReview(progress, rating, nowValue = new Date()) {
  const current = normalizeLearningProgress(progress);
  const now = toDate(nowValue);

  if (current.state === LEARNING_STATES.SUSPENDED) {
    return {
      ...current,
      updatedAt: now.toISOString()
    };
  }

  if (rating === REVIEW_RATINGS.AGAIN) {
    return normalizeLearningProgress({
      ...current,
      state: LEARNING_STATES.LEARNING,
      lapseCount: current.lapseCount + 1,
      reviewCount: current.reviewCount + 1,
      intervalDays: 0,
      easeFactor: clampEaseFactor(current.easeFactor - 0.2),
      dueAt: addMinutes(now, 10).toISOString(),
      lastReviewedAt: now.toISOString(),
      updatedAt: now.toISOString()
    });
  }

  if (rating === REVIEW_RATINGS.HARD) {
    const nextInterval = Math.max(1, Math.ceil(current.intervalDays * 1.2) || 1);
    return normalizeLearningProgress({
      ...current,
      state: LEARNING_STATES.REVIEW,
      reviewCount: current.reviewCount + 1,
      intervalDays: nextInterval,
      easeFactor: clampEaseFactor(current.easeFactor - 0.15),
      dueAt: addDays(now, nextInterval).toISOString(),
      lastReviewedAt: now.toISOString(),
      updatedAt: now.toISOString()
    });
  }

  if (rating === REVIEW_RATINGS.EASY) {
    const baseInterval = current.intervalDays || 1;
    const nextInterval = Math.max(3, Math.ceil(baseInterval * current.easeFactor * 1.35));
    return normalizeLearningProgress({
      ...current,
      state: nextInterval >= 21 ? LEARNING_STATES.MASTERED : LEARNING_STATES.REVIEW,
      reviewCount: current.reviewCount + 1,
      intervalDays: nextInterval,
      easeFactor: clampEaseFactor(current.easeFactor + 0.15),
      dueAt: addDays(now, nextInterval).toISOString(),
      lastReviewedAt: now.toISOString(),
      updatedAt: now.toISOString()
    });
  }

  const baseInterval = current.intervalDays || 1;
  const nextInterval = Math.max(1, Math.ceil(baseInterval * current.easeFactor));
  return normalizeLearningProgress({
    ...current,
    state: nextInterval >= 21 ? LEARNING_STATES.MASTERED : LEARNING_STATES.REVIEW,
    reviewCount: current.reviewCount + 1,
    intervalDays: nextInterval,
    dueAt: addDays(now, nextInterval).toISOString(),
    lastReviewedAt: now.toISOString(),
    updatedAt: now.toISOString()
  });
}

function markMastered(progress, nowValue = new Date()) {
  const current = normalizeLearningProgress(progress);
  const now = toDate(nowValue);

  return normalizeLearningProgress({
    ...current,
    state: LEARNING_STATES.MASTERED,
    dueAt: addDays(now, Math.max(30, current.intervalDays || 30)).toISOString(),
    updatedAt: now.toISOString()
  });
}

function suspendProgress(progress, nowValue = new Date()) {
  const current = normalizeLearningProgress(progress);
  const now = toDate(nowValue);

  return normalizeLearningProgress({
    ...current,
    state: LEARNING_STATES.SUSPENDED,
    updatedAt: now.toISOString()
  });
}

function resumeProgress(progress, nowValue = new Date()) {
  const current = normalizeLearningProgress(progress);
  const now = toDate(nowValue);

  return normalizeLearningProgress({
    ...current,
    state: current.reviewCount > 0 ? LEARNING_STATES.REVIEW : LEARNING_STATES.NEW,
    dueAt: now.toISOString(),
    updatedAt: now.toISOString()
  });
}

function isDue(progress, nowValue = new Date()) {
  const current = normalizeLearningProgress(progress);

  if (
    current.state === LEARNING_STATES.MASTERED ||
    current.state === LEARNING_STATES.SUSPENDED
  ) {
    return false;
  }

  return toDate(current.dueAt).getTime() <= toDate(nowValue).getTime();
}

function getDueProgressItems(progressItems = [], nowValue = new Date()) {
  return progressItems
    .map((item) => normalizeLearningProgress(item))
    .filter((item) => isDue(item, nowValue))
    .sort((left, right) => toDate(left.dueAt).getTime() - toDate(right.dueAt).getTime());
}

function summarizeLearningProgress(progressItems = [], nowValue = new Date()) {
  const normalized = progressItems.map((item) => normalizeLearningProgress(item));
  const typeCounts = Object.values(LEARNING_ITEM_TYPES).reduce((counts, itemType) => {
    counts[itemType] = normalized.filter((item) => item.itemType === itemType).length;
    return counts;
  }, {});

  return {
    total: normalized.length,
    due: getDueProgressItems(normalized, nowValue).length,
    newCount: normalized.filter((item) => item.state === LEARNING_STATES.NEW).length,
    learningCount: normalized.filter((item) => item.state === LEARNING_STATES.LEARNING).length,
    reviewCount: normalized.filter((item) => item.state === LEARNING_STATES.REVIEW).length,
    masteredCount: normalized.filter((item) => item.state === LEARNING_STATES.MASTERED).length,
    suspendedCount: normalized.filter((item) => item.state === LEARNING_STATES.SUSPENDED).length,
    typeCounts
  };
}

module.exports = {
  LEARNING_ITEM_TYPES,
  LEARNING_STATES,
  REVIEW_RATINGS,
  createLearningProgress,
  getDueProgressItems,
  isDue,
  markMastered,
  normalizeLearningItem,
  normalizeLearningProgress,
  resumeProgress,
  scheduleReview,
  summarizeLearningProgress,
  suspendProgress
};

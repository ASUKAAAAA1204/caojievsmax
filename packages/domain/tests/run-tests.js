const assert = require('node:assert/strict');

const {
  NODE_TEXT_LIMITS,
  MAX_DRAFT_GROUPS,
  MAX_DRAFT_ITEMS_PER_GROUP,
  addDraftGroup,
  addDraftWord,
  buildEditorForm,
  clone,
  removeDraftGroup,
  removeDraftWord,
  sanitizeNodePayload,
  updateDraftGroupTitle,
  updateDraftRoot,
  updateDraftWord
} = require('../src/mindmap');
const {
  normalizePhraseRecord,
  sortPhraseRecords,
  toLegacyRecord
} = require('../src/records');
const {
  LEARNING_ITEM_TYPES,
  LEARNING_STATES,
  REVIEW_RATINGS,
  createLearningProgress,
  getDueProgressItems,
  isDue,
  markMastered,
  normalizeLearningItem,
  resumeProgress,
  scheduleReview,
  summarizeLearningProgress,
  suspendProgress
} = require('../src/learning');
const {
  buildGeneratorCandidateTokens,
  countSharedCharacters,
  rankDictionaryPhrases,
  rankGeneratorCandidates,
  selectGeneratorAnchor,
  tokenizeEnglishText
} = require('../src/dictionary');

function run(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    console.error(error && error.stack ? error.stack : error);
    process.exitCode = 1;
  }
}

function buildDraft() {
  return {
    recordId: 'record-1',
    templateId: 'classic-tree',
    rootTitle: '健康',
    rootSubtitle: 'jian4 kang1',
    rootHint: 'initial hint',
    groups: [
      {
        id: 'group-1',
        title: '核心搭配',
        items: [
          {
            id: 'item-1',
            text: '健康管理',
            pinyin: 'jian4 kang1 guan3 li3',
            note: '说明'
          }
        ]
      }
    ],
    contentVersion: 'v1',
    updatedAt: '2026-04-14T00:00:00.000Z'
  };
}

run('sanitizeNodePayload keeps shared node limits stable', () => {
  const root = sanitizeNodePayload('root', {
    chinese: ' 超长超长超长超长超长超长超长超长超长 ',
    english1: ' a very long pinyin field that should be clipped ',
    english2: ' a very long hint field that should be clipped '
  });

  assert.ok(root.chinese.length <= NODE_TEXT_LIMITS.root.chinese);
  assert.ok(root.english1.length <= NODE_TEXT_LIMITS.root.english1);
  assert.ok(root.english2.length <= NODE_TEXT_LIMITS.root.english2);
  assert.ok(!root.chinese.startsWith(' '));
});

run('buildEditorForm maps word nodes to the shared editor shape', () => {
  const form = buildEditorForm({
    type: 'word',
    english: 'term',
    chinese: '释义',
    partOfSpeech: 'n.'
  });

  assert.equal(form.english, 'term');
  assert.equal(form.chinese, '释义');
  assert.equal(form.partOfSpeech, 'n.');
});

run('normalizePhraseRecord maps legacy records to mobile-friendly shape', () => {
  const record = normalizePhraseRecord({
    _id: 'record-1',
    globalCenter: {
      chinese: '健康',
      english1: 'jian4 kang1',
      english2: '已命中词典主词条'
    },
    groups: [
      {
        groupCenter: '核心搭配',
        relatedWords: [{ word: '健康管理', pinyin: 'jian4 kang1 guan3 li3', note: '说明' }]
      }
    ],
    createTime: '2026-04-14T00:00:00.000Z',
    updatedTime: '2026-04-14T01:00:00.000Z',
    isCollected: true,
    meta: {
      sourceMode: 'cloud-cedict-exact-groups',
      matchedTheme: '健康',
      dictUsed: true,
      exactMatch: true
    }
  });

  assert.equal(record.id, 'record-1');
  assert.equal(record.center.pinyin, 'jian4 kang1');
  assert.equal(record.groups[0].items[0].text, '健康管理');
  assert.equal(record.isCollected, true);
});

run('toLegacyRecord preserves small-program field compatibility', () => {
  const legacy = toLegacyRecord({
    id: 'record-1',
    center: {
      chinese: '教育',
      pinyin: 'jiao4 yu4',
      hint: '线索'
    },
    groups: [
      {
        id: 'group-1',
        title: '核心搭配',
        items: [{ id: 'item-1', text: '教育资源', pinyin: 'jiao4 yu4 zi1 yuan2', note: '说明' }]
      }
    ],
    createdAt: '2026-04-14T00:00:00.000Z',
    updatedAt: '2026-04-14T01:00:00.000Z',
    isCollected: false,
    meta: {
      sourceMode: 'local',
      matchedTheme: '教育',
      dictUsed: false
    }
  });

  assert.equal(legacy.globalCenter.english1, 'jiao4 yu4');
  assert.equal(legacy.groups[0].groupCenter, '核心搭配');
  assert.equal(legacy.groups[0].relatedWords[0].word, '教育资源');
});

run('sortPhraseRecords orders by updatedAt descending', () => {
  const records = sortPhraseRecords([
    { id: 'older', updatedAt: '2026-04-14T01:00:00.000Z' },
    { id: 'newer', updatedAt: '2026-04-14T02:00:00.000Z' }
  ]);

  assert.deepEqual(
    records.map((item) => item.id),
    ['newer', 'older']
  );
});

run('mindmap editor updates root, group and word with sanitization', () => {
  const draft = buildDraft();
  const rootUpdated = updateDraftRoot(draft, {
    rootTitle: '  超长超长超长超长超长超长超长超长超长标题  ',
    rootSubtitle: ' pinyin field ',
    rootHint: ' hint field '.repeat(10)
  });
  const groupUpdated = updateDraftGroupTitle(rootUpdated, 'group-1', '  branch title '.repeat(6));
  const wordUpdated = updateDraftWord(groupUpdated, 'group-1', 'item-1', {
    text: '  example text '.repeat(6),
    note: ' note field '.repeat(6),
    pinyin: ' noun phrase '.repeat(4)
  });

  assert.ok(wordUpdated.rootTitle.length <= NODE_TEXT_LIMITS.root.chinese);
  assert.ok(wordUpdated.groups[0].title.length <= NODE_TEXT_LIMITS.group.groupCenter);
  assert.ok(wordUpdated.groups[0].items[0].text.length <= NODE_TEXT_LIMITS.word.english);
  assert.ok(wordUpdated.groups[0].items[0].note.length <= NODE_TEXT_LIMITS.word.chinese);
  assert.ok(wordUpdated.groups[0].items[0].pinyin.length <= NODE_TEXT_LIMITS.word.partOfSpeech);
});

run('mindmap editor enforces add and remove bounds', () => {
  let draft = buildDraft();

  for (let index = 1; index < MAX_DRAFT_GROUPS; index += 1) {
    draft = addDraftGroup(draft);
  }
  assert.equal(draft.groups.length, MAX_DRAFT_GROUPS);
  assert.throws(() => addDraftGroup(draft));

  let itemDraft = clone(buildDraft());
  for (let index = 1; index < MAX_DRAFT_ITEMS_PER_GROUP; index += 1) {
    itemDraft = addDraftWord(itemDraft, 'group-1');
  }
  assert.equal(itemDraft.groups[0].items.length, MAX_DRAFT_ITEMS_PER_GROUP);
  assert.throws(() => addDraftWord(itemDraft, 'group-1'));

  assert.throws(() => removeDraftGroup(buildDraft(), 'group-1'));
  assert.throws(() => removeDraftWord(buildDraft(), 'group-1', 'item-1'));

  const removableDraft = addDraftGroup(buildDraft());
  const afterGroupDelete = removeDraftGroup(removableDraft, removableDraft.groups[1].id);
  assert.equal(afterGroupDelete.groups.length, 1);

  const removableWordDraft = addDraftWord(buildDraft(), 'group-1');
  const removableWordId = removableWordDraft.groups[0].items[1].id;
  const afterWordDelete = removeDraftWord(removableWordDraft, 'group-1', removableWordId);
  assert.equal(afterWordDelete.groups[0].items.length, 1);
});

run('learning progress creates immediately due new words', () => {
  const now = '2026-05-17T00:00:00.000Z';
  const progress = createLearningProgress('word-academic', now);

  assert.equal(progress.itemId, 'word-academic');
  assert.equal(progress.wordId, 'word-academic');
  assert.equal(progress.itemType, LEARNING_ITEM_TYPES.WORD);
  assert.equal(progress.state, LEARNING_STATES.NEW);
  assert.equal(progress.dueAt, now);
  assert.equal(isDue(progress, now), true);
});

run('learning item normalizes words, phrases and subthemes', () => {
  const word = normalizeLearningItem({
    wordId: 'word-coherent',
    wordText: 'coherent',
    phonetic: '/koʊˈhɪrənt/',
    meaning: '连贯的',
    tags: ['cet6']
  });
  const phraseProgress = createLearningProgress({
    itemId: 'phrase-social-mobility',
    itemType: LEARNING_ITEM_TYPES.PHRASE,
    title: 'social mobility',
    meaning: '社会流动'
  }, '2026-05-17T00:00:00.000Z');
  const subthemeProgress = createLearningProgress({
    itemId: 'subtheme-education-policy',
    itemType: LEARNING_ITEM_TYPES.SUBTHEME,
    title: 'education policy'
  }, '2026-05-17T00:00:00.000Z');

  assert.equal(word.itemId, 'word-coherent');
  assert.equal(word.itemType, LEARNING_ITEM_TYPES.WORD);
  assert.equal(word.title, 'coherent');
  assert.equal(phraseProgress.itemId, 'phrase-social-mobility');
  assert.equal(phraseProgress.wordId, 'phrase-social-mobility');
  assert.equal(phraseProgress.itemType, LEARNING_ITEM_TYPES.PHRASE);
  assert.equal(subthemeProgress.itemType, LEARNING_ITEM_TYPES.SUBTHEME);
});

run('learning review schedules again as short relearning interval', () => {
  const now = '2026-05-17T00:00:00.000Z';
  const progress = createLearningProgress('word-coherent', now);
  const scheduled = scheduleReview(progress, REVIEW_RATINGS.AGAIN, now);

  assert.equal(scheduled.state, LEARNING_STATES.LEARNING);
  assert.equal(scheduled.reviewCount, 1);
  assert.equal(scheduled.lapseCount, 1);
  assert.equal(scheduled.intervalDays, 0);
  assert.equal(scheduled.dueAt, '2026-05-17T00:10:00.000Z');
});

run('learning review promotes good and easy ratings into review queue', () => {
  const now = '2026-05-17T00:00:00.000Z';
  const progress = createLearningProgress('word-subtle', now);
  const good = scheduleReview(progress, REVIEW_RATINGS.GOOD, now);
  const easy = scheduleReview(good, REVIEW_RATINGS.EASY, now);

  assert.equal(good.state, LEARNING_STATES.REVIEW);
  assert.equal(good.intervalDays, 3);
  assert.equal(good.dueAt, '2026-05-20T00:00:00.000Z');
  assert.equal(easy.state, LEARNING_STATES.REVIEW);
  assert.ok(easy.intervalDays > good.intervalDays);
  assert.ok(easy.easeFactor > good.easeFactor);
});

run('learning progress supports suspend, resume and mastered state', () => {
  const now = '2026-05-17T00:00:00.000Z';
  const progress = scheduleReview(createLearningProgress('word-resilient', now), REVIEW_RATINGS.GOOD, now);
  const suspended = suspendProgress(progress, now);
  const resumed = resumeProgress(suspended, now);
  const mastered = markMastered(resumed, now);

  assert.equal(suspended.state, LEARNING_STATES.SUSPENDED);
  assert.equal(isDue(suspended, now), false);
  assert.equal(resumed.state, LEARNING_STATES.REVIEW);
  assert.equal(resumed.dueAt, now);
  assert.equal(mastered.state, LEARNING_STATES.MASTERED);
  assert.equal(isDue(mastered, now), false);
});

run('learning summary counts due and state buckets', () => {
  const now = '2026-05-17T00:00:00.000Z';
  const progressItems = [
    createLearningProgress('word-new', now),
    scheduleReview(createLearningProgress('word-review', now), REVIEW_RATINGS.GOOD, now),
    markMastered(createLearningProgress('word-mastered', now), now)
  ];
  const due = getDueProgressItems(progressItems, now);
  const summary = summarizeLearningProgress(progressItems, now);

  assert.deepEqual(
    due.map((item) => item.wordId),
    ['word-new']
  );
  assert.equal(summary.total, 3);
  assert.equal(summary.due, 1);
  assert.equal(summary.newCount, 1);
  assert.equal(summary.reviewCount, 1);
  assert.equal(summary.masteredCount, 1);
  assert.equal(summary.typeCounts.word, 3);
});

run('learning summary counts item types', () => {
  const now = '2026-05-17T00:00:00.000Z';
  const summary = summarizeLearningProgress([
    createLearningProgress({ itemId: 'word-critical', itemType: LEARNING_ITEM_TYPES.WORD }, now),
    createLearningProgress({ itemId: 'phrase-critical-thinking', itemType: LEARNING_ITEM_TYPES.PHRASE }, now),
    createLearningProgress({ itemId: 'subtheme-critical-analysis', itemType: LEARNING_ITEM_TYPES.SUBTHEME }, now)
  ], now);

  assert.equal(summary.total, 3);
  assert.equal(summary.typeCounts.word, 1);
  assert.equal(summary.typeCounts.phrase, 1);
  assert.equal(summary.typeCounts.subtheme, 1);
});

run('dictionary generator helpers rank candidate words deterministically', () => {
  const candidates = rankGeneratorCandidates([
    {
      word: '学习',
      rank: 100,
      score: 420000,
      tags: ['common', 'cet-theme', 'cet-high-frequency']
    },
    {
      word: '学习方法',
      rank: 5000,
      score: 180000,
      tags: ['common']
    },
    {
      word: '无关词',
      rank: null,
      score: 10,
      tags: []
    },
    {
      word: '学习方法',
      rank: 5000,
      score: 180000,
      tags: ['common']
    }
  ], {
    query: '教育',
    anchor: '学习'
  });

  assert.deepEqual(
    candidates.map((item) => item.word),
    ['学习', '学习方法']
  );
  assert.deepEqual(buildGeneratorCandidateTokens('教育', '学习').slice(0, 2), ['教育', '学习']);
  assert.equal(countSharedCharacters('学习教育', '学习方法'), 2);
});

run('dictionary phrase helpers rank related phrases by tokens', () => {
  const ranked = rankDictionaryPhrases([
    {
      phrase: 'academic achievement',
      chinese: '学习教育短语',
      relatedTo: ['academic', 'achievement', 'study'],
      source: 'cet-high-frequency'
    },
    {
      phrase: 'green development',
      chinese: '环境议题短语',
      relatedTo: ['green', 'development'],
      source: 'cet-high-frequency'
    }
  ], {
    tokens: ['academic', 'study'],
    category: '学习教育'
  });

  assert.equal(ranked[0].phrase.phrase, 'academic achievement');
  assert.deepEqual(tokenizeEnglishText('Academic achievement, and study outcomes.'), ['academic', 'achievement', 'and', 'study', 'outcomes']);
});

run('dictionary generator anchor selection prefers user input before theme anchors', () => {
  const entriesByToken = {
    '大学生活': [{ word: '大学生活', pinyin: 'da4 xue2 sheng1 huo2' }],
    '学习': [{ word: '学习', pinyin: 'xue2 xi2' }],
    '心理': [{ word: '心理健康', pinyin: 'xin1 li3 jian4 kang1' }]
  };
  const lookupWords = (token) => entriesByToken[token] || [];

  const exact = selectGeneratorAnchor({
    query: '大学生活',
    themeHint: { anchor: '学习', category: '校园教育' },
    lookupWords
  });
  const fallbackAnchor = selectGeneratorAnchor({
    query: '不存在',
    themeHint: { anchor: '学习', category: '校园教育' },
    lookupWords
  });
  const tokenFallback = selectGeneratorAnchor({
    query: '心理状态',
    themeHint: null,
    lookupWords
  });

  assert.equal(exact.anchor, '大学生活');
  assert.equal(exact.anchorEntry.word, '大学生活');
  assert.equal(fallbackAnchor.anchor, '学习');
  assert.equal(fallbackAnchor.anchorEntry.word, '学习');
  assert.equal(tokenFallback.anchor, '心理');
  assert.equal(tokenFallback.anchorEntry.word, '心理健康');
});

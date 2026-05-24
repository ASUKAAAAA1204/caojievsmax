const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const MiniSearch = require('minisearch');
const { CET_THEME_HINT_MAP, CET_THEME_META_MAP, CATEGORY_SUPPLEMENT_GROUPS } = require('./cet-theme-catalog');
const { QUALITY_GROUP_TITLES, getQualityGroups, hasQualityOverride } = require('./uncommon-quality-supplements');

const GROUP_COUNT = 5;
const MAX_ITEMS_PER_GROUP = 6;
const MIN_ITEMS_PER_GROUP = 4;
const MAX_WORD_LENGTH = 8;
const STOP_TOKENS = new Set([
  'and',
  'the',
  'for',
  'with',
  'from',
  'that',
  'this',
  'into',
  'one',
  'two',
  'sth',
  'sb',
  'also',
  'variant',
  'classifier',
  'surname',
  'used',
  'abbr',
  'old'
]);
const REJECT_GLOSS_PATTERNS = [
  /surname/i,
  /variant of/i,
  /old name/i,
  /classifier/i,
  /abbr\./i,
  /abbr for/i,
  /place name/i,
  /county/i,
  /province/i,
  /district/i,
  /township/i,
  /town\b/i,
  /village/i,
  /dynasty/i,
  /newspaper/i,
  /person name/i,
  /name of/i
];
const STRONG_REJECT_SUFFIXES = [
  '时报',
  '日报',
  '晚报',
  '电视台',
  '电视',
  '广播台',
  '委员会',
  '检察院',
  '法院',
  '政府',
  '集团',
  '公司',
  '大学',
  '部长',
  '强国',
  '组织',
  '办公室',
  '中心',
  '工程师',
  '管理员'
];
const SOFT_REJECT_SUFFIXES = [
  '厅',
  '部',
  '局',
  '委',
  '署',
  '司',
  '处',
  '院',
  '社',
  '馆',
  '网',
  '组织',
  '协议',
  '程序',
  '装置'
];
const NOISY_WORD_PATTERNS = [
  /恩格$/,
  /组织$/,
  /办公室$/,
  /管理员$/,
  /工程师$/,
  /地址转换$/,
  /版权管理$/,
  /越多越反动$/,
  /世界知识产权组织$/,
  /国务院新闻办公室$/,
  /萤幕/,
  /屏幕保护程序/,
  /保护神$/,
  /保护伞$/,
  /虫$/,
  /命理学$/,
  /水军$/,
  /特工$/,
  /铁路$/,
  /知识产权组织$/,
  /文化城$/,
  /酒桌文化$/,
  /文化大革命$/,
  /龙山文化$/,
  /良渚文化$/,
  /东巴文化$/,
  /文化沙漠$/,
  /文化荒漠$/
];

let cachedDictionary = null;
let cachedMiniSearch = null;

function normalizeChinese(text) {
  return String(text || '').replace(/\s+/g, '').trim();
}

function isChineseWord(text) {
  return /^[\u3400-\u9fff]+$/.test(text);
}

function splitGlosses(definition) {
  return String(definition || '')
    .split('/')
    .map((item) => item.trim())
    .filter(Boolean);
}

function tokenizeGlosses(glosses) {
  const tokens = new Set();

  glosses.forEach((gloss) => {
    String(gloss)
      .toLowerCase()
      .split(/[^a-z]+/)
      .map((token) => token.trim())
      .filter((token) => token.length >= 3 && !STOP_TOKENS.has(token))
      .forEach((token) => tokens.add(token));
  });

  return Array.from(tokens);
}

function buildWordSubstrings(word) {
  const tokens = new Set();
  const maxWindow = Math.min(word.length, 4);

  for (let size = 2; size <= maxWindow; size += 1) {
    for (let index = 0; index + size <= word.length; index += 1) {
      tokens.add(word.slice(index, index + size));
    }
  }

  return Array.from(tokens);
}

function hasAnySuffix(word, suffixes) {
  return suffixes.some((suffix) => word.endsWith(suffix));
}

function isInstitutionLikeWord(word) {
  return hasAnySuffix(word, STRONG_REJECT_SUFFIXES) || hasAnySuffix(word, SOFT_REJECT_SUFFIXES);
}

function isNoisyWord(word) {
  return NOISY_WORD_PATTERNS.some((pattern) => pattern.test(word));
}

function buildQualityPenalty(word, glosses) {
  let penalty = 0;
  const joinedGlosses = glosses.join(' / ');

  if (hasAnySuffix(word, STRONG_REJECT_SUFFIXES)) {
    penalty += 80;
  }
  if (hasAnySuffix(word, SOFT_REJECT_SUFFIXES)) {
    penalty += 30;
  }
  if (word.length >= 6) {
    penalty += (word.length - 5) * 6;
  }
  if (word.length >= 7) {
    penalty += (word.length - 6) * 20;
  }
  if (isNoisyWord(word)) {
    penalty += 120;
  }

  REJECT_GLOSS_PATTERNS.forEach((pattern) => {
    if (pattern.test(joinedGlosses)) {
      penalty += 50;
    }
  });

  return penalty;
}

function parseCedictLine(line) {
  if (!line || line.startsWith('#')) {
    return null;
  }

  const match = line.match(/^(\S+)\s+(\S+)\s+\[(.+?)\]\s+\/(.+)\/$/);
  if (!match) {
    return null;
  }

  const [, traditional, simplified, pinyin, definition] = match;
  const word = simplified || traditional;

  if (!isChineseWord(word) || word.length < 2 || word.length > MAX_WORD_LENGTH) {
    return null;
  }

  const glosses = splitGlosses(definition);
  if (!glosses.length) {
    return null;
  }

  return {
    traditional,
    word,
    pinyin,
    glosses,
    tokens: tokenizeGlosses(glosses),
    substrings: buildWordSubstrings(word),
    qualityPenalty: buildQualityPenalty(word, glosses)
  };
}

function getDictionaryFilePath() {
  const localDataPath = path.join(__dirname, 'cedict_ts.u8.gz');
  if (fs.existsSync(localDataPath)) {
    return localDataPath;
  }

  return path.resolve(__dirname, '..', '..', '..', '..', 'cedict_ts.u8.gz');
}

function loadDictionary() {
  if (cachedDictionary) {
    return cachedDictionary;
  }

  const dictionaryPath = getDictionaryFilePath();
  if (!fs.existsSync(dictionaryPath)) {
    throw new Error('未找到 CEDICT 数据文件，请先同步 cedict_ts.u8.gz');
  }

  const rawBuffer = fs.readFileSync(dictionaryPath);
  const content = zlib.gunzipSync(rawBuffer).toString('utf8');
  const entries = [];
  const exactMap = new Map();

  content.split(/\r?\n/).forEach((line) => {
    const entry = parseCedictLine(line);
    if (!entry) {
      return;
    }

    const index = entries.push(entry) - 1;
    if (!exactMap.has(entry.word)) {
      exactMap.set(entry.word, []);
    }
    exactMap.get(entry.word).push(index);
  });

  cachedDictionary = {
    entries,
    exactMap
  };

  return cachedDictionary;
}

function buildMiniSearch(dictionary) {
  if (cachedMiniSearch) {
    return cachedMiniSearch;
  }

  const miniSearch = new MiniSearch({
    fields: ['word', 'glossText', 'tokenText', 'substringText'],
    storeFields: ['id'],
    tokenize: (text) => String(text || '').split(/\s+/).filter(Boolean)
  });

  miniSearch.addAll(
    dictionary.entries.map((entry, index) => ({
      id: index,
      word: entry.word,
      glossText: entry.glosses.join(' '),
      tokenText: entry.tokens.join(' '),
      substringText: entry.substrings.join(' ')
    }))
  );

  cachedMiniSearch = miniSearch;
  return cachedMiniSearch;
}

function uniqueChars(text) {
  return Array.from(new Set(String(text || '').split('').filter(Boolean)));
}

function countSharedChars(left, right) {
  const rightChars = new Set(uniqueChars(right));
  return uniqueChars(left).reduce((count, char) => count + (rightChars.has(char) ? 1 : 0), 0);
}

function countTokenOverlap(leftTokens, rightTokens) {
  if (!leftTokens.length || !rightTokens.length) {
    return 0;
  }

  const rightSet = new Set(rightTokens);
  return leftTokens.reduce((count, token) => count + (rightSet.has(token) ? 1 : 0), 0);
}

function getEntriesByWord(dictionary, word) {
  return (dictionary.exactMap.get(word) || []).map((index) => dictionary.entries[index]);
}

function resolveThemeHint(query) {
  return CET_THEME_HINT_MAP[query] || '';
}

function resolveThemeMeta(query) {
  return CET_THEME_META_MAP[query] || null;
}

function pickAnchors(query, dictionary) {
  const exactEntries = getEntriesByWord(dictionary, query);
  if (exactEntries.length) {
    return [
      {
        word: query,
        entries: exactEntries,
        exact: true
      }
    ];
  }

  const hint = resolveThemeHint(query);
  if (hint) {
    const hintEntries = getEntriesByWord(dictionary, hint);
    if (hintEntries.length) {
      return [
        {
          word: hint,
          entries: hintEntries,
          exact: false
        }
      ];
    }
  }

  const candidates = [];
  for (let length = Math.min(query.length, 6); length >= 2; length -= 1) {
    for (let start = 0; start + length <= query.length; start += 1) {
      const slice = query.slice(start, start + length);
      const entries = getEntriesByWord(dictionary, slice);
      if (!entries.length) {
        continue;
      }

      candidates.push({
        word: slice,
        entries,
        exact: false,
        score: length * 100 - start * 5 - entries[0].qualityPenalty
      });
    }
  }

  const seen = new Set();
  return candidates
    .sort((left, right) => right.score - left.score)
    .filter((item) => {
      if (seen.has(item.word)) {
        return false;
      }
      seen.add(item.word);
      return true;
    })
    .slice(0, 2);
}

function buildSeedMetadata(query, anchors) {
  const tokens = new Set();
  const glosses = [];

  anchors.forEach((anchor) => {
    anchor.entries.forEach((entry) => {
      entry.tokens.forEach((token) => tokens.add(token));
      entry.glosses.slice(0, 2).forEach((gloss) => glosses.push(gloss));
    });
  });

  const primary = anchors[0];
  const primaryEntry = primary && primary.entries[0];

  return {
    anchorWord: primary ? primary.word : query,
    exactMatch: Boolean(primary && primary.exact),
    pinyin: primaryEntry ? primaryEntry.pinyin : '',
    tokens: Array.from(tokens),
    glossSummary: glosses.slice(0, 3).join('；')
  };
}

function computeCandidateScore(query, anchorWords, seedTokens, entry) {
  const containsQuery = entry.word.includes(query);
  const containsAnchor = anchorWords.some((anchor) => entry.word.includes(anchor));
  const startsWithAnchor = anchorWords.some((anchor) => entry.word.startsWith(anchor));
  const endsWithAnchor = anchorWords.some((anchor) => entry.word.endsWith(anchor));
  const tokenOverlap = countTokenOverlap(seedTokens, entry.tokens);
  const sharedChars = countSharedChars(query, entry.word);
  const lengthBonus = entry.word.length <= 4 ? 10 : 0;

  let score = 0;

  if (containsQuery) {
    score += 120;
  }
  if (containsAnchor) {
    score += 80;
  }
  if (startsWithAnchor) {
    score += 16;
  }
  if (endsWithAnchor) {
    score += 16;
  }

  score += tokenOverlap * 28;
  score += sharedChars * 18;
  score += lengthBonus;
  score -= entry.qualityPenalty;

  return {
    containsQuery,
    containsAnchor,
    startsWithAnchor,
    endsWithAnchor,
    tokenOverlap,
    sharedChars,
    score
  };
}

function isUsableCandidate(metrics) {
  if (metrics.score < 24) {
    return false;
  }
  if (!metrics.containsAnchor && metrics.tokenOverlap === 0 && metrics.sharedChars < 2) {
    return false;
  }
  return true;
}

function isHighQualityCandidate(entry) {
  if (isInstitutionLikeWord(entry.word) || isNoisyWord(entry.word)) {
    return false;
  }

  if (entry.word.length > 6 && entry.qualityPenalty > 20) {
    return false;
  }

  return entry.qualityPenalty < 65;
}

function buildCandidatePool(query, dictionary, seedMetadata) {
  const miniSearch = buildMiniSearch(dictionary);
  const anchorWords = [seedMetadata.anchorWord];
  const searchTexts = Array.from(
    new Set(
      [query, seedMetadata.anchorWord]
        .concat(seedMetadata.tokens.slice(0, 4))
        .filter((item) => item && String(item).trim())
    )
  );
  const searchScores = new Map();
  const pool = [];
  const seenWords = new Set();

  searchTexts.forEach((text, queryIndex) => {
    const results = miniSearch.search(text, {
      prefix: true,
      fuzzy: text.length >= 4 ? 0.2 : false,
      combineWith: 'OR',
      fields: ['word', 'substringText', 'tokenText', 'glossText'],
      boost: {
        word: queryIndex === 0 ? 8 : 6,
        substringText: 6,
        tokenText: 3,
        glossText: 1
      }
    });

    results.forEach((result) => {
      const current = searchScores.get(result.id) || 0;
      searchScores.set(result.id, current + result.score);
    });
  });

  Array.from(searchScores.entries())
    .sort((left, right) => right[1] - left[1])
    .forEach(([entryId, searchScore]) => {
      const entry = dictionary.entries[entryId];
    if (entry.word === query || seenWords.has(entry.word) || !isHighQualityCandidate(entry)) {
      return;
    }

    const metrics = computeCandidateScore(query, anchorWords, seedMetadata.tokens, entry);
    if (!isUsableCandidate(metrics)) {
      return;
    }

    seenWords.add(entry.word);
    pool.push({
      entry,
      searchScore,
      ...metrics
    });
    });

  return pool.sort((left, right) => (right.score + right.searchScore) - (left.score + left.searchScore));
}

function createWordItem(entry, relationLabel) {
  const note = `${relationLabel}：${entry.word}，${entry.glosses.slice(0, 2).join('；')}`;
  return {
    word: entry.word,
    pinyin: entry.pinyin,
    note,
    english: entry.word,
    partOfSpeech: entry.pinyin,
    chinese: note
  };
}

function createFallbackItem(baseWord, relationLabel) {
  const note = `${relationLabel}：可用于讨论“${baseWord}”在具体语境中的含义和作用`;
  return {
    word: baseWord,
    pinyin: '',
    note,
    english: baseWord,
    partOfSpeech: '',
    chinese: note
  };
}

function createSupplementItem(word, relationLabel) {
  const note = `${relationLabel}：适合在作文或口语中说明“${word}”这一主题要点`;
  return {
    word,
    pinyin: '',
    note,
    english: word,
    partOfSpeech: '',
    chinese: note
  };
}

function createQualitySupplementItem(word, relationLabel) {
  const note = `${relationLabel}：用于展开“${word}”的概念、问题或解决思路`;
  return {
    word,
    pinyin: '',
    note,
    english: word,
    partOfSpeech: '',
    chinese: note
  };
}

function buildQuerySpecificQualityWords(query, groupIndex) {
  const templates = [
    ['概念', '背景'],
    ['问题', '风险'],
    ['场景', '案例'],
    ['策略', '治理'],
    ['价值', '趋势']
  ];

  return (templates[groupIndex] || templates[0]).map((suffix) => `${query}${suffix}`);
}

function pushSupplementWords(items, usedWords, words, relationLabel, maxItems = MAX_ITEMS_PER_GROUP) {
  words.forEach((word) => {
    if (items.length >= maxItems || usedWords.has(word)) {
      return;
    }

    usedWords.add(word);
    items.push(createQualitySupplementItem(word, relationLabel));
  });
}

function takeUniqueItems(title, relationLabel, pool, usedWords, supplementWords = [], fallbackWords = []) {
  const items = [];
  const priorityWords = supplementWords.slice(0, 2);
  const remainingSupplementWords = supplementWords.slice(2);

  priorityWords.forEach((word) => {
    if (items.length >= MAX_ITEMS_PER_GROUP || usedWords.has(word)) {
      return;
    }

    usedWords.add(word);
    items.push(createSupplementItem(word, relationLabel));
  });

  pool.forEach((candidate) => {
    if (items.length >= MAX_ITEMS_PER_GROUP || usedWords.has(candidate.entry.word)) {
      return;
    }

    usedWords.add(candidate.entry.word);
    items.push(createWordItem(candidate.entry, relationLabel));
  });

  remainingSupplementWords.forEach((word) => {
    if (items.length >= MIN_ITEMS_PER_GROUP || usedWords.has(word)) {
      return;
    }

    usedWords.add(word);
    items.push(createSupplementItem(word, relationLabel));
  });

  fallbackWords.forEach((word) => {
    if (items.length >= MIN_ITEMS_PER_GROUP || usedWords.has(word)) {
      return;
    }

    usedWords.add(word);
    items.push(createFallbackItem(word, relationLabel));
  });

  return {
    groupCenter: title,
    relatedWords: items.slice(0, MAX_ITEMS_PER_GROUP)
  };
}

function takeQualityFirstItems(title, relationLabel, pool, usedWords, qualityWords = [], supplementWords = [], fallbackWords = []) {
  const items = [];

  pushSupplementWords(items, usedWords, qualityWords, relationLabel);

  if (items.length >= MIN_ITEMS_PER_GROUP && qualityWords.length >= MIN_ITEMS_PER_GROUP) {
    return {
      groupCenter: title,
      relatedWords: items.slice(0, MAX_ITEMS_PER_GROUP)
    };
  }

  pool.forEach((candidate) => {
    if (items.length >= MAX_ITEMS_PER_GROUP || usedWords.has(candidate.entry.word)) {
      return;
    }

    usedWords.add(candidate.entry.word);
    items.push(createWordItem(candidate.entry, relationLabel));
  });

  supplementWords.forEach((word) => {
    if (items.length >= MIN_ITEMS_PER_GROUP || usedWords.has(word)) {
      return;
    }

    usedWords.add(word);
    items.push(createSupplementItem(word, relationLabel));
  });

  fallbackWords.forEach((word) => {
    if (items.length >= MIN_ITEMS_PER_GROUP || usedWords.has(word)) {
      return;
    }

    usedWords.add(word);
    items.push(createFallbackItem(word, relationLabel));
  });

  return {
    groupCenter: title,
    relatedWords: items.slice(0, MAX_ITEMS_PER_GROUP)
  };
}

function buildGroups(query, seedMetadata, candidates, themeMeta) {
  const anchor = seedMetadata.anchorWord;
  const usedWords = new Set();
  const supplementGroups = themeMeta ? CATEGORY_SUPPLEMENT_GROUPS[themeMeta.category] || [] : [];
  const qualityGroups = getQualityGroups(query, themeMeta?.category);
  const useExactQualityGroups = hasQualityOverride(query);

  const directPool = candidates.filter(
    (item) => item.containsAnchor && item.entry.qualityPenalty < 60 && !isInstitutionLikeWord(item.entry.word)
  );
  const suffixPool = candidates.filter(
    (item) => item.startsWithAnchor && item.entry.qualityPenalty < 45 && !isInstitutionLikeWord(item.entry.word)
  );
  const prefixPool = candidates.filter(
    (item) => item.endsWithAnchor && item.entry.qualityPenalty < 45 && !isInstitutionLikeWord(item.entry.word)
  );
  const tokenPool = candidates.filter(
    (item) => item.tokenOverlap > 0 && item.entry.qualityPenalty < 55 && !isInstitutionLikeWord(item.entry.word)
  );
  const charPool = candidates.filter(
    (item) => item.sharedChars >= 2 && item.entry.qualityPenalty < 65 && !isInstitutionLikeWord(item.entry.word)
  );

  if (qualityGroups) {
    return QUALITY_GROUP_TITLES.map((title, groupIndex) => {
      const relationLabel = title;
      const categoryQualityWords = qualityGroups[groupIndex] || [];
      const qualityWords = useExactQualityGroups ? categoryQualityWords : buildQuerySpecificQualityWords(query, groupIndex);
      const supplementWords = useExactQualityGroups
        ? supplementGroups[groupIndex] || []
        : [...categoryQualityWords, ...(supplementGroups[groupIndex] || [])];
      const pool =
        groupIndex === 0
          ? directPool
          : groupIndex === 1
            ? tokenPool
            : groupIndex === 2
              ? suffixPool
              : groupIndex === 3
                ? prefixPool
                : charPool;

      return takeQualityFirstItems(
        title,
        relationLabel,
        pool,
        usedWords,
        qualityWords,
        supplementWords,
        [`${anchor}相关`, `${anchor}表达`, `${anchor}应用`, `${anchor}视角`]
      );
    }).slice(0, GROUP_COUNT);
  }

  const groups = [
    takeUniqueItems(
      '概念界定',
      '概念界定',
      directPool,
      usedWords,
      [...buildQuerySpecificQualityWords(query, 0), ...(supplementGroups[0] || [])],
      [`${anchor}相关`, `${anchor}主题`, `${anchor}表达`, `${anchor}释义`]
    ),
    takeUniqueItems(
      '问题成因',
      '问题成因',
      suffixPool,
      usedWords,
      [...buildQuerySpecificQualityWords(query, 1), ...(supplementGroups[1] || [])],
      [`${anchor}方法`, `${anchor}应用`, `${anchor}管理`, `${anchor}规划`]
    ),
    takeUniqueItems(
      '场景应用',
      '场景应用',
      prefixPool,
      usedWords,
      [...buildQuerySpecificQualityWords(query, 2), ...(supplementGroups[2] || [])],
      [`身心${anchor}`, `全面${anchor}`, `长期${anchor}`, `日常${anchor}`]
    ),
    takeUniqueItems(
      '应对策略',
      '应对策略',
      tokenPool,
      usedWords,
      [...buildQuerySpecificQualityWords(query, 3), ...(supplementGroups[3] || [])],
      [`${anchor}场景`, `${anchor}问题`, `${anchor}经验`, `${anchor}案例`]
    ),
    takeUniqueItems(
      '延伸观点',
      '延伸观点',
      charPool,
      usedWords,
      [...buildQuerySpecificQualityWords(query, 4), ...(supplementGroups[4] || [])],
      [`${anchor}趋势`, `${anchor}方案`, `${anchor}实践`, `${anchor}视角`]
    )
  ];

  return groups.slice(0, GROUP_COUNT);
}

function buildRecord(rawQuery) {
  const query = normalizeChinese(rawQuery);
  if (!query || !isChineseWord(query)) {
    throw new Error('仅支持输入中文词语');
  }

  const dictionary = loadDictionary();
  const themeMeta = resolveThemeMeta(query);
  const anchors = pickAnchors(query, dictionary);
  const seedMetadata = buildSeedMetadata(query, anchors);
  const candidates = buildCandidatePool(query, dictionary, seedMetadata);
  const groups = buildGroups(query, seedMetadata, candidates, themeMeta);

  const line2 = seedMetadata.exactMatch
    ? seedMetadata.glossSummary || '已命中词典主词条'
    : `未命中精确词典，按核心片段“${seedMetadata.anchorWord}”扩展`;

  return {
    globalCenter: {
      chinese: query,
      english1: seedMetadata.pinyin || '未命中精确拼音',
      english2: line2
    },
    groups,
    isCollected: false,
    meta: {
      sourceMode: seedMetadata.exactMatch ? 'cloud-cedict-exact-groups' : 'cloud-cedict-anchor-groups',
      matchedTheme: seedMetadata.anchorWord,
      dictUsed: true,
      exactMatch: seedMetadata.exactMatch
    }
  };
}

module.exports = {
  buildRecord,
  loadDictionary,
  normalizeChinese
};

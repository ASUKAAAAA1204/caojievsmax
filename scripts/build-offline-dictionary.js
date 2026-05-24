const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.join(__dirname, '..');
const CEDICT_PATH = path.join(ROOT_DIR, 'cedict_ts.u8');
const PHRASE_PATH = path.join(ROOT_DIR, 'phrases.json');
const SEGMENTIT_PATH_CANDIDATES = [
  path.join(ROOT_DIR, 'node_modules', 'segmentit', 'dist', 'umd', 'segmentit.js'),
  path.join(ROOT_DIR, 'packageeval', 'node_modules', 'segmentit', 'dist', 'umd', 'segmentit.js')
];
const OUTPUT_PATH = path.join(
  ROOT_DIR,
  'apps',
  'mobile',
  'src',
  'features',
  'records',
  'offline-lexicon.generated.json'
);

const MAX_WORDS = 15000;
const MIN_WORD_LENGTH = 2;
const MAX_WORD_LENGTH = 6;
const LOOKUP_MAX_WINDOW = 4;
const LOOKUP_MAX_BUCKET_SIZE = 256;
const SEARCH_PREFIX_MAX_WINDOW = 4;
const SEARCH_MAX_BUCKET_SIZE = 160;

const { CET_THEME_CATALOG, CATEGORY_SUPPLEMENT_GROUPS } = require('../packages/domain/src/generator/cet-theme-catalog');
const {
  CET_HIGH_FREQUENCY_WORDS,
  CET_HIGH_FREQUENCY_PHRASES
} = require('./cet-high-frequency-supplements');
const { CET_SIX_SUBTHEME_SUPPLEMENTS } = require('./cet-six-subtheme-supplements');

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
  '强国'
];

const SOFT_REJECT_SUFFIXES = ['县', '部', '局', '委', '网', '台', '大', '院', '社', '省', '站'];

const PRODUCT_BLOCKED_WORDS = new Set([
  '淫水',
  '尼玛',
  '大解',
  '名妓',
  '产道',
  '刺死',
  '墨绿色'
]);

const PRODUCT_REJECT_GLOSS_PATTERNS = [
  /arousal fluid/i,
  /courtesan/i,
  /defecate/i,
  /empty one's bowels/i,
  /internet slang.*你媽/i,
  /internet slang.*你妈/i,
  /stab to death/i,
  /birth canal/i,
  /guano/i,
  /excrement/i
];

const GEO_REFERENCE_GLOSS_PATTERN = /^see .*(县|縣|市|区|區|自治州|prefecture|county|district)/i;
const PROPER_NOUN_LIKE_PINYIN_PATTERN = /^[A-Z]/;

const CATEGORY_TOKEN_HINTS = {
  '校园教育': ['academic', 'education', 'school', 'campus', 'student', 'course', 'class', 'exam', 'reading', 'writing'],
  '个人成长': ['personal', 'growth', 'habit', 'goal', 'skill', 'communication', 'teamwork', 'confidence', 'efficiency'],
  '科技网络': ['technology', 'digital', 'network', 'internet', 'online', 'data', 'algorithm', 'ai', 'intelligence', 'privacy', 'media'],
  '环境生态': ['environment', 'green', 'carbon', 'energy', 'resource', 'pollution', 'sustainable', 'ecology', 'climate'],
  '健康生活': ['health', 'mental', 'stress', 'emotion', 'food', 'diet', 'nutrition', 'sleep', 'exercise', 'safety', 'hygiene'],
  '就业职场': ['career', 'job', 'work', 'employment', 'business', 'market', 'finance', 'financial', 'office', 'salary'],
  '文化旅游': ['culture', 'travel', 'tourism', 'heritage', 'museum', 'tradition', 'exchange', 'festival', 'history'],
  '社会议题': ['society', 'social', 'community', 'public', 'housing', 'traffic', 'privacy', 'consumer', 'policy', 'welfare'],
  '价值观念': ['value', 'integrity', 'honesty', 'rule', 'responsibility', 'respect', 'trust', 'civilization', 'ethic']
};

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

function hasAnySuffix(word, suffixes) {
  return suffixes.some((suffix) => word.endsWith(suffix));
}

function shouldRejectProductWord(word, pinyin, glosses) {
  const joinedGlosses = glosses.join(' / ');

  return (
    PRODUCT_BLOCKED_WORDS.has(word) ||
    GEO_REFERENCE_GLOSS_PATTERN.test(joinedGlosses) ||
    PROPER_NOUN_LIKE_PINYIN_PATTERN.test(String(pinyin || '')) ||
    PRODUCT_REJECT_GLOSS_PATTERNS.some((pattern) => pattern.test(joinedGlosses))
  );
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
  if (word.length >= 5) {
    penalty += (word.length - 4) * 8;
  }

  REJECT_GLOSS_PATTERNS.forEach((pattern) => {
    if (pattern.test(joinedGlosses)) {
      penalty += 50;
    }
  });

  return penalty;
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

  if (!isChineseWord(word) || word.length < MIN_WORD_LENGTH || word.length > MAX_WORD_LENGTH) {
    return null;
  }

  const glosses = splitGlosses(definition);
  if (!glosses.length) {
    return null;
  }

  if (shouldRejectProductWord(word, pinyin, glosses)) {
    return null;
  }

  return {
    traditional,
    word,
    pinyin,
    glosses,
    glossText: glosses.slice(0, 2).join('；'),
    tokens: tokenizeGlosses(glosses),
    qualityPenalty: buildQualityPenalty(word, glosses)
  };
}

function parseCedictEntries() {
  const lines = fs.readFileSync(CEDICT_PATH, 'utf8').split(/\r?\n/);
  return lines.map(parseCedictLine).filter(Boolean);
}

function decodeEscapedUnicode(text) {
  return text.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function parseSegmentitRanks() {
  const segmentitPath = SEGMENTIT_PATH_CANDIDATES.find((candidatePath) => fs.existsSync(candidatePath));

  if (!segmentitPath) {
    return new Map();
  }

  const source = fs.readFileSync(segmentitPath, 'utf8');
  const match = source.match(/an="([\s\S]*?)",sn=/);
  if (!match) {
    return new Map();
  }

  const raw = decodeEscapedUnicode(match[1]).replace(/\\n/g, '\n');
  const lines = raw.split('\n').filter(Boolean);
  const rankMap = new Map();

  lines.forEach((line) => {
    const normalizedLine = line.replace(/^\uFEFF/, '').trim();
    const [word, , rankValue] = normalizedLine.split('|');
    const rank = Number.parseInt(rankValue, 10);

    if (!word || !Number.isFinite(rank)) {
      return;
    }

    rankMap.set(word, rank);
  });

  return rankMap;
}

function collectThemeTerms() {
  const terms = new Set();

  CET_THEME_CATALOG.forEach((item) => {
    terms.add(normalizeChinese(item.theme));
    terms.add(normalizeChinese(item.anchor));
  });

  Object.values(CATEGORY_SUPPLEMENT_GROUPS).forEach((groups) => {
    groups.flat().forEach((word) => terms.add(normalizeChinese(word)));
  });

  CET_SIX_SUBTHEME_SUPPLEMENTS.forEach((theme) => {
    terms.add(normalizeChinese(theme.theme));
    (theme.aliases || []).forEach((alias) => terms.add(normalizeChinese(alias)));
    theme.subThemes.forEach((subTheme) => {
      subTheme.words.forEach((word) => terms.add(normalizeChinese(word.text)));
    });
  });

  return terms;
}

function collectCategoryProfiles() {
  const profiles = {};

  Object.keys(CATEGORY_SUPPLEMENT_GROUPS).forEach((category) => {
    profiles[category] = {
      chineseTerms: new Set(),
      englishTokens: new Set(CATEGORY_TOKEN_HINTS[category] || [])
    };
  });

  CET_THEME_CATALOG.forEach((item) => {
    const profile = profiles[item.category];
    if (!profile) {
      return;
    }

    profile.chineseTerms.add(normalizeChinese(item.theme));
    profile.chineseTerms.add(normalizeChinese(item.anchor));
  });

  Object.entries(CATEGORY_SUPPLEMENT_GROUPS).forEach(([category, groups]) => {
    const profile = profiles[category];
    if (!profile) {
      return;
    }

    groups.flat().forEach((term) => profile.chineseTerms.add(normalizeChinese(term)));
  });

  CET_HIGH_FREQUENCY_WORDS.forEach((entry) => {
    const profile = profiles[entry.category];
    if (!profile) {
      return;
    }

    profile.chineseTerms.add(normalizeChinese(entry.word));
    (entry.tokens || []).forEach((token) => profile.englishTokens.add(String(token).toLowerCase()));
  });

  CET_SIX_SUBTHEME_SUPPLEMENTS.forEach((theme) => {
    const profile = profiles[theme.category];
    if (!profile) {
      return;
    }

    profile.chineseTerms.add(normalizeChinese(theme.theme));
    (theme.aliases || []).forEach((alias) => profile.chineseTerms.add(normalizeChinese(alias)));
    theme.subThemes.forEach((subTheme) => {
      subTheme.words.forEach((word) => profile.chineseTerms.add(normalizeChinese(word.text)));
      subTheme.phrases.forEach((phrase) => {
        String(phrase.text || '')
          .toLowerCase()
          .split(/[^a-z]+/)
          .filter((token) => token.length >= 3)
          .forEach((token) => profile.englishTokens.add(token));
      });
    });
  });

  return profiles;
}

function inferProductCategory(entry, categoryProfiles) {
  const scored = Object.entries(categoryProfiles).map(([category, profile]) => {
    let score = 0;
    const word = normalizeChinese(entry.word);
    const glossTokens = new Set(entry.tokens || []);

    profile.chineseTerms.forEach((term) => {
      if (!term || term.length < 2) {
        return;
      }

      if (word === term) {
        score += 8;
      } else if (word.includes(term) || term.includes(word)) {
        score += 4;
      }
    });

    profile.englishTokens.forEach((token) => {
      if (glossTokens.has(token)) {
        score += 2;
      }
    });

    return { category, score };
  }).filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score);

  if (!scored.length || scored[0].score < 2) {
    return '';
  }

  if (scored[1] && scored[0].score === scored[1].score && scored[0].score < 8) {
    return '';
  }

  return scored[0].category;
}

function buildWordScore(entry, rankMap, themeTerms) {
  const rank = rankMap.get(entry.word);
  const commonScore = Number.isFinite(rank) ? Math.max(0, 220000 - rank) : -6000;
  const themeBoost = themeTerms.has(entry.word) ? 80000 : 0;
  const shortWordBoost = entry.word.length === 2 ? 5000 : entry.word.length === 3 ? 3000 : 1000;
  const tokenBoost = Math.min(entry.tokens.length, 4) * 500;

  return {
    rank: Number.isFinite(rank) ? rank : null,
    score: commonScore + themeBoost + shortWordBoost + tokenBoost - entry.qualityPenalty * 120
  };
}

function curateWordEntries(entries, rankMap, themeTerms, categoryProfiles) {
  const bestEntries = new Map();

  entries.forEach((entry) => {
    const { score, rank } = buildWordScore(entry, rankMap, themeTerms);
    const category = inferProductCategory(entry, categoryProfiles);
    const candidate = {
      word: entry.word,
      pinyin: entry.pinyin,
      gloss: entry.glossText,
      rank,
      score,
      tags: [
        ...(rank !== null ? ['common'] : []),
        ...(themeTerms.has(entry.word) ? ['cet-theme'] : []),
        ...(category ? ['product-candidate', category] : ['raw-dictionary'])
      ],
      ...(category ? { category } : {}),
      tokens: entry.tokens
    };

    const current = bestEntries.get(entry.word);
    if (!current || candidate.score > current.score) {
      bestEntries.set(entry.word, candidate);
    }
  });

  return Array.from(bestEntries.values())
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      const leftRank = left.rank ?? Number.MAX_SAFE_INTEGER;
      const rightRank = right.rank ?? Number.MAX_SAFE_INTEGER;
      if (leftRank !== rightRank) {
        return leftRank - rightRank;
      }

      if (left.word.length !== right.word.length) {
        return left.word.length - right.word.length;
      }

      return left.word.localeCompare(right.word, 'zh-Hans-CN');
    })
    .slice(0, MAX_WORDS);
}

function mergeSupplementWords(words) {
  const byWord = new Map(words.map((entry) => [entry.word, entry]));

  CET_HIGH_FREQUENCY_WORDS.forEach((entry, index) => {
    const current = byWord.get(entry.word);
    const supplementScore = 420000 - index;
    const tags = Array.from(
      new Set([...(current?.tags || []), 'cet-high-frequency', 'cet-theme', entry.category])
    );

    byWord.set(entry.word, {
      word: entry.word,
      pinyin: entry.pinyin,
      gloss: entry.gloss,
      rank: current?.rank ?? null,
      score: Math.max(current?.score ?? 0, supplementScore),
      tags,
      category: entry.category,
      tokens: entry.tokens
    });
  });

  return Array.from(byWord.values()).sort((left, right) => right.score - left.score);
}

function buildLookupTokens(word) {
  const tokens = new Set([word]);
  const maxWindow = Math.min(word.length, LOOKUP_MAX_WINDOW);

  for (let size = 2; size <= maxWindow; size += 1) {
    for (let index = 0; index + size <= word.length; index += 1) {
      tokens.add(word.slice(index, index + size));
    }
  }

  Array.from(new Set(word.split(''))).forEach((char) => tokens.add(char));
  return Array.from(tokens);
}

function buildLookup(words) {
  const lookup = {};

  words.forEach((entry, index) => {
    buildLookupTokens(entry.word).forEach((token) => {
      if (!lookup[token]) {
        lookup[token] = [];
      }

      const bucket = lookup[token];
      if (bucket.length < LOOKUP_MAX_BUCKET_SIZE) {
        bucket.push(index);
      }
    });
  });

  return lookup;
}

function addIndexValue(index, key, value, maxBucketSize = SEARCH_MAX_BUCKET_SIZE) {
  if (!key) {
    return;
  }

  if (!index[key]) {
    index[key] = [];
  }

  const bucket = index[key];
  if (bucket.length < maxBucketSize && !bucket.includes(value)) {
    bucket.push(value);
  }
}

function buildWordPrefixTokens(word) {
  const tokens = [];
  const maxWindow = Math.min(word.length, SEARCH_PREFIX_MAX_WINDOW);

  for (let size = 2; size <= maxWindow; size += 1) {
    tokens.push(word.slice(0, size));
  }

  return tokens;
}

function buildSearchIndex(words, phrases) {
  const wordExact = {};
  const wordPrefix = {};
  const wordToken = {};
  const phraseExact = {};
  const phraseToken = {};

  words.forEach((entry, index) => {
    addIndexValue(wordExact, normalizeChinese(entry.word), index);
    buildWordPrefixTokens(entry.word).forEach((token) => addIndexValue(wordPrefix, token, index));
    (Array.isArray(entry.tokens) ? entry.tokens : []).forEach((token) => {
      addIndexValue(wordToken, String(token).toLowerCase().trim(), index);
    });
    tokenizeGlosses([entry.gloss]).forEach((token) => addIndexValue(wordToken, token, index));
  });

  phrases.forEach((entry, index) => {
    addIndexValue(phraseExact, String(entry.phrase || '').toLowerCase().trim(), index);
    (Array.isArray(entry.relatedTo) ? entry.relatedTo : []).forEach((token) => {
      addIndexValue(phraseToken, String(token).toLowerCase().trim(), index);
    });
    String(entry.phrase || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .map((token) => token.trim())
      .filter((token) => token.length >= 2)
      .forEach((token) => addIndexValue(phraseToken, token, index));
  });

  return {
    version: 1,
    wordExact,
    wordPrefix,
    wordToken,
    phraseExact,
    phraseToken
  };
}

function buildThemeHints() {
  return CET_THEME_CATALOG.reduce((map, item) => {
    map[normalizeChinese(item.theme)] = {
      anchor: normalizeChinese(item.anchor),
      category: item.category
    };
    return map;
  }, {});
}

function buildAnchorsToThemes() {
  return CET_THEME_CATALOG.reduce((map, item) => {
    const anchor = normalizeChinese(item.anchor);
    if (!map[anchor]) {
      map[anchor] = [];
    }

    map[anchor].push(normalizeChinese(item.theme));
    return map;
  }, {});
}

function buildSubThemeSupplements() {
  return CET_SIX_SUBTHEME_SUPPLEMENTS.reduce((map, theme) => {
    const normalizedTheme = normalizeChinese(theme.theme);
    const payload = {
      theme: normalizedTheme,
      category: theme.category,
      subThemes: theme.subThemes
    };

    map[normalizedTheme] = payload;
    (theme.aliases || []).forEach((alias) => {
      map[normalizeChinese(alias)] = payload;
    });

    return map;
  }, {});
}

function titleCasePhrase(phrase) {
  return String(phrase || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`)
    .join(' ');
}

function inferPhraseLabel(tokens) {
  const tokenSet = new Set(tokens);

  if (['academic', 'education', 'study', 'learn', 'learning', 'school', 'student'].some((token) => tokenSet.has(token))) {
    return '学习教育短语';
  }

  if (['work', 'job', 'career', 'business', 'management', 'professional'].some((token) => tokenSet.has(token))) {
    return '职场表达短语';
  }

  if (['health', 'healthy', 'medical', 'safety', 'exercise'].some((token) => tokenSet.has(token))) {
    return '健康生活短语';
  }

  if (['culture', 'travel', 'tour', 'local', 'city'].some((token) => tokenSet.has(token))) {
    return '文化旅行短语';
  }

  if (['environment', 'energy', 'climate', 'green'].some((token) => tokenSet.has(token))) {
    return '环境议题短语';
  }

  if (['technology', 'digital', 'online', 'network', 'data'].some((token) => tokenSet.has(token))) {
    return '科技网络短语';
  }

  return '常用搭配短语';
}

function buildPhraseExample(phrase, tokens) {
  const label = inferPhraseLabel(tokens);
  const titledPhrase = titleCasePhrase(phrase);

  if (label === '学习教育短语') {
    return `Use "${phrase}" when discussing courses, learning outcomes, or campus topics.`;
  }

  if (label === '职场表达短语') {
    return `Use "${phrase}" for workplace plans, career topics, or project updates.`;
  }

  if (label === '健康生活短语') {
    return `Use "${phrase}" when writing about health habits, safety, or wellbeing.`;
  }

  if (label === '文化旅行短语') {
    return `Use "${phrase}" for travel notes, culture topics, or local experiences.`;
  }

  if (label === '环境议题短语') {
    return `Use "${phrase}" when explaining environmental issues or sustainable choices.`;
  }

  if (label === '科技网络短语') {
    return `Use "${phrase}" for technology, online services, or digital life.`;
  }

  return `${titledPhrase} is a reusable collocation for topic expansion.`;
}

function curatePhrases(phrases) {
  const phraseMap = new Map();
  const normalizedPhrases = phrases.map((item) => {
    const relatedTo = Array.isArray(item.relatedTo)
      ? item.relatedTo.map((token) => String(token).toLowerCase()).filter(Boolean)
      : [];
    const phrase = String(item.phrase || '').trim();

    return {
      phrase,
      chinese: inferPhraseLabel(relatedTo),
      relatedTo,
      example: buildPhraseExample(phrase, relatedTo)
    };
  });

  const supplementPhrases = CET_HIGH_FREQUENCY_PHRASES.map((item) => ({
    ...item,
    source: 'cet-high-frequency'
  }));
  const commonPhrases = normalizedPhrases.map((item) => ({
    ...item,
    source: 'common-phrase-bank'
  }));

  [...supplementPhrases, ...commonPhrases].forEach((item) => {
    if (!item.phrase || phraseMap.has(item.phrase)) {
      return;
    }

    phraseMap.set(item.phrase, item);
  });

  return Array.from(phraseMap.values());
}

function buildOfflineLexicon() {
  const entries = parseCedictEntries();
  const rankMap = parseSegmentitRanks();
  const themeTerms = collectThemeTerms();
  const categoryProfiles = collectCategoryProfiles();
  const curatedWords = mergeSupplementWords(curateWordEntries(entries, rankMap, themeTerms, categoryProfiles));
  const phrases = curatePhrases(JSON.parse(fs.readFileSync(PHRASE_PATH, 'utf8')));

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    stats: {
      wordCount: curatedWords.length,
      phraseCount: phrases.length,
      themeCount: CET_THEME_CATALOG.length,
      sourceSummary: {
        cedictEntries: entries.length,
        segmentitRanks: rankMap.size,
        cetSupplementWords: CET_HIGH_FREQUENCY_WORDS.length,
        cetSupplementPhrases: CET_HIGH_FREQUENCY_PHRASES.length,
        cetSixSubThemeThemes: CET_SIX_SUBTHEME_SUPPLEMENTS.length
      }
    },
    words: curatedWords,
    lookup: buildLookup(curatedWords),
    searchIndex: buildSearchIndex(curatedWords, phrases),
    themeHints: buildThemeHints(),
    anchorToThemes: buildAnchorsToThemes(),
    subThemeSupplements: buildSubThemeSupplements(),
    categorySupplementGroups: CATEGORY_SUPPLEMENT_GROUPS,
    phrases
  };
}

function ensureOutputDirectory() {
  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
}

function writeLexiconFile(lexicon) {
  ensureOutputDirectory();
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(lexicon), 'utf8');
}

function main() {
  const lexicon = buildOfflineLexicon();
  writeLexiconFile(lexicon);

  console.log(
    JSON.stringify(
      {
        output: OUTPUT_PATH,
        wordCount: lexicon.stats.wordCount,
        phraseCount: lexicon.stats.phraseCount,
        themeCount: lexicon.stats.themeCount
      },
      null,
      2
    )
  );
}

main();

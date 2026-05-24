const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const lexiconPath = path.join(root, 'apps', 'mobile', 'src', 'features', 'records', 'offline-lexicon.generated.json');
const fixturePath = path.join(root, 'quality-fixtures', 'core-inputs.json');
const reportsDir = path.join(root, 'reports');
const markdownReportPath = path.join(reportsDir, 'lexicon-product-quality.md');
const jsonReportPath = path.join(reportsDir, 'lexicon-product-quality.json');

const DEFAULT_THRESHOLDS = Object.freeze({
  minCategorizedRatio: 0.8,
  maxGeoReferenceRatio: 0.02,
  maxProperNounLikeRatio: 0.05,
  maxBlockedGlossMatches: 0,
  maxBlockedExactMatches: 0
});

const BLOCKED_WORDS = new Set([
  '淫水',
  '尼玛',
  '大解',
  '名妓',
  '产道',
  '刺死'
]);

const BLOCKED_GLOSS_PATTERNS = [
  ['adult-fluid', /arousal fluid/i],
  ['courtesan', /courtesan/i],
  ['defecation', /defecate|empty one's bowels/i],
  ['insult-slang', /internet slang.*你媽|internet slang.*你妈/i],
  ['violence', /stab to death/i],
  ['medical-adult', /birth canal/i],
  ['waste', /guano|excrement/i]
];

const GEO_REFERENCE_PATTERN = /^see .*(县|縣|市|区|區|自治州|prefecture|county|district)/i;
const PROPER_NOUN_LIKE_PINYIN = /^[A-Z]/;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function compact(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9\u3400-\u9fff]+/g, '');
}

function wordHasAnyToken(word, tokens) {
  const haystack = compact([word.word, word.gloss, word.category, ...(word.tokens || [])].join(' '));
  return tokens.some((token) => haystack.includes(compact(token)));
}

function isBlockedByGloss(word) {
  const gloss = String(word.gloss || '');
  return BLOCKED_GLOSS_PATTERNS.find(([, pattern]) => pattern.test(gloss)) || null;
}

function isGeoReference(word) {
  return GEO_REFERENCE_PATTERN.test(String(word.gloss || ''));
}

function isProperNounLike(word) {
  return PROPER_NOUN_LIKE_PINYIN.test(String(word.pinyin || ''));
}

function hasUsefulCategory(word) {
  return typeof word.category === 'string' && word.category.trim().length > 0;
}

function isProductEligible(word) {
  return (
    word &&
    !BLOCKED_WORDS.has(word.word) &&
    !isBlockedByGloss(word) &&
    !isGeoReference(word) &&
    !isProperNounLike(word) &&
    hasUsefulCategory(word)
  );
}

function buildFixtureResult(fixture, words, lexicon) {
  const exactWord = words.find((word) => word.word === fixture.input) || null;
  const candidates = words.filter((word) => {
    if (!isProductEligible(word)) {
      return false;
    }

    if (fixture.category && word.category === fixture.category) {
      return true;
    }

    return wordHasAnyToken(word, fixture.tokens || []);
  });

  const candidateWords = new Set(candidates.map((word) => word.word));
  const missingMustHave = (fixture.mustHave || []).filter((word) => !candidateWords.has(word) && fixture.input !== word);
  const forbiddenHits = (fixture.forbidden || []).filter((value) => {
    const target = compact(value);
    return words.some((word) => compact([word.word, word.gloss].join(' ')).includes(target));
  });

  const failures = [];

  if (!exactWord && !lexicon.themeHints?.[fixture.input]) {
    failures.push('missing-exact-or-theme-hint');
  }

  if (candidates.length < fixture.minApprovedWords) {
    failures.push(`candidate-count-${candidates.length}-below-${fixture.minApprovedWords}`);
  }

  if (missingMustHave.length > 0) {
    failures.push(`missing-must-have:${missingMustHave.join('|')}`);
  }

  if (forbiddenHits.length > 0) {
    failures.push(`forbidden-hit:${forbiddenHits.join('|')}`);
  }

  return {
    input: fixture.input,
    category: fixture.category,
    exactWord: Boolean(exactWord),
    themeHint: Boolean(lexicon.themeHints?.[fixture.input]),
    approvedCandidateCount: candidates.length,
    sampleCandidates: candidates.slice(0, 8).map((word) => word.word),
    missingMustHave,
    forbiddenHits,
    passed: failures.length === 0,
    failures
  };
}

function summarizeIssueSamples(items, mapper) {
  return items.slice(0, 12).map(mapper);
}

function runAudit(options = {}) {
  const thresholds = { ...DEFAULT_THRESHOLDS, ...(options.thresholds || {}) };
  const lexicon = readJson(lexiconPath);
  const fixtures = readJson(fixturePath);
  const words = Array.isArray(lexicon.words) ? lexicon.words : [];
  const phrases = Array.isArray(lexicon.phrases) ? lexicon.phrases : [];

  const blockedExactMatches = words.filter((word) => BLOCKED_WORDS.has(word.word));
  const blockedGlossMatches = words
    .map((word) => ({ word, match: isBlockedByGloss(word) }))
    .filter((item) => item.match);
  const geoReferenceEntries = words.filter(isGeoReference);
  const properNounLikeEntries = words.filter(isProperNounLike);
  const categorizedWords = words.filter(hasUsefulCategory);
  const fixtureResults = fixtures.map((fixture) => buildFixtureResult(fixture, words, lexicon));

  const categoryCoverageRatio = words.length === 0 ? 0 : categorizedWords.length / words.length;
  const geoReferenceRatio = words.length === 0 ? 0 : geoReferenceEntries.length / words.length;
  const properNounLikeRatio = words.length === 0 ? 0 : properNounLikeEntries.length / words.length;

  const failures = [];

  if (categoryCoverageRatio < thresholds.minCategorizedRatio) {
    failures.push('category-coverage-too-low');
  }

  if (geoReferenceRatio > thresholds.maxGeoReferenceRatio) {
    failures.push('geo-reference-ratio-too-high');
  }

  if (properNounLikeRatio > thresholds.maxProperNounLikeRatio) {
    failures.push('proper-noun-like-ratio-too-high');
  }

  if (blockedGlossMatches.length > thresholds.maxBlockedGlossMatches) {
    failures.push('blocked-gloss-matches-present');
  }

  if (blockedExactMatches.length > thresholds.maxBlockedExactMatches) {
    failures.push('blocked-exact-words-present');
  }

  const failedFixtures = fixtureResults.filter((result) => !result.passed);
  if (failedFixtures.length > 0) {
    failures.push('core-fixture-coverage-failed');
  }

  const audit = {
    status: failures.length === 0 ? 'PASS' : 'FAIL',
    generatedAt: new Date().toISOString(),
    paths: {
      lexicon: lexiconPath,
      fixtures: fixturePath
    },
    summary: {
      wordCount: words.length,
      phraseCount: phrases.length,
      categorizedWords: categorizedWords.length,
      categoryCoverageRatio,
      geoReferenceCount: geoReferenceEntries.length,
      geoReferenceRatio,
      properNounLikeCount: properNounLikeEntries.length,
      properNounLikeRatio
    },
    thresholds,
    blocked: {
      exactMatches: summarizeIssueSamples(blockedExactMatches, (word) => ({
        word: word.word,
        pinyin: word.pinyin,
        gloss: word.gloss,
        tags: word.tags
      })),
      exactMatchCount: blockedExactMatches.length,
      glossMatches: summarizeIssueSamples(blockedGlossMatches, ({ word, match }) => ({
        word: word.word,
        pinyin: word.pinyin,
        gloss: word.gloss,
        code: match[0]
      })),
      glossMatchCount: blockedGlossMatches.length
    },
    geo: {
      sampleEntries: summarizeIssueSamples(geoReferenceEntries, (word) => ({
        word: word.word,
        pinyin: word.pinyin,
        gloss: word.gloss
      }))
    },
    properNouns: {
      sampleEntries: summarizeIssueSamples(properNounLikeEntries, (word) => ({
        word: word.word,
        pinyin: word.pinyin,
        gloss: word.gloss
      }))
    },
    fixtures: fixtureResults,
    failures
  };

  if (options.writeReports !== false) {
    writeReports(audit);
  }

  return audit;
}

function pct(value) {
  return `${(value * 100).toFixed(2)}%`;
}

function mdTable(rows, columns) {
  const header = `| ${columns.map((column) => column.label).join(' | ')} |`;
  const separator = `| ${columns.map(() => '---').join(' | ')} |`;
  const body = rows.map((row) => `| ${columns.map((column) => String(column.value(row) ?? '').replace(/\|/g, '/')).join(' | ')} |`);
  return [header, separator, ...body].join('\n');
}

function writeReports(audit) {
  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(jsonReportPath, `${JSON.stringify(audit, null, 2)}\n`, 'utf8');

  const lines = [
    '# Lexicon Product Quality Audit',
    '',
    `- Status: ${audit.status}`,
    `- Generated At: ${audit.generatedAt}`,
    `- Words: ${audit.summary.wordCount}`,
    `- Phrases: ${audit.summary.phraseCount}`,
    `- Categorized Words: ${audit.summary.categorizedWords} (${pct(audit.summary.categoryCoverageRatio)})`,
    `- Geo Reference Entries: ${audit.summary.geoReferenceCount} (${pct(audit.summary.geoReferenceRatio)})`,
    `- Proper-noun-like Entries: ${audit.summary.properNounLikeCount} (${pct(audit.summary.properNounLikeRatio)})`,
    `- Blocked Exact Matches: ${audit.blocked.exactMatchCount}`,
    `- Blocked Gloss Matches: ${audit.blocked.glossMatchCount}`,
    '',
    '## Failures',
    '',
    audit.failures.length > 0 ? audit.failures.map((failure) => `- ${failure}`).join('\n') : '- None',
    '',
    '## Blocked Exact Samples',
    '',
    mdTable(audit.blocked.exactMatches, [
      { label: 'word', value: (row) => row.word },
      { label: 'pinyin', value: (row) => row.pinyin },
      { label: 'gloss', value: (row) => row.gloss }
    ]),
    '',
    '## Blocked Gloss Samples',
    '',
    mdTable(audit.blocked.glossMatches, [
      { label: 'word', value: (row) => row.word },
      { label: 'code', value: (row) => row.code },
      { label: 'gloss', value: (row) => row.gloss }
    ]),
    '',
    '## Core Fixture Coverage',
    '',
    mdTable(audit.fixtures, [
      { label: 'input', value: (row) => row.input },
      { label: 'category', value: (row) => row.category },
      { label: 'candidates', value: (row) => row.approvedCandidateCount },
      { label: 'passed', value: (row) => row.passed },
      { label: 'failures', value: (row) => row.failures.join('; ') }
    ]),
    ''
  ];

  fs.writeFileSync(markdownReportPath, `${lines.join('\n')}\n`, 'utf8');
}

if (require.main === module) {
  const audit = runAudit({ writeReports: true });
  console.log(`Lexicon product quality: ${audit.status}`);
  console.log(`Report: ${markdownReportPath}`);

  if (process.argv.includes('--fail-on-issues') && audit.status !== 'PASS') {
    process.exitCode = 1;
  }
}

module.exports = {
  BLOCKED_WORDS,
  DEFAULT_THRESHOLDS,
  runAudit
};

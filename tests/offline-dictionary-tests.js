const assert = require('node:assert/strict');
const path = require('path');

const lexiconPath = path.join(
  __dirname,
  '..',
  'apps',
  'mobile',
  'src',
  'features',
  'records',
  'offline-lexicon.generated.json'
);
const lexicon = require(lexiconPath);

const HEALTH = '\u5065\u5eb7';
const EDUCATION = '\u6559\u80b2';
const COLLEGE_LIFE = '\u5927\u5b66\u751f\u6d3b';
const STUDY = '\u5b66\u4e60';
const ENVIRONMENT = '\u73af\u5883';
const ARTIFICIAL_INTELLIGENCE = '\u4eba\u5de5\u667a\u80fd';

assert.ok(lexicon.stats.wordCount >= 13000, `offline word bank too small: ${lexicon.stats.wordCount}`);
assert.ok(lexicon.stats.phraseCount >= 4050, `offline phrase bank too small: ${lexicon.stats.phraseCount}`);
assert.ok(lexicon.stats.themeCount >= 100, `theme coverage too small: ${lexicon.stats.themeCount}`);
assert.ok(Array.isArray(lexicon.lookup[HEALTH]) && lexicon.lookup[HEALTH].length > 0, `lookup should contain ${HEALTH}`);
assert.ok(Array.isArray(lexicon.lookup[EDUCATION]) && lexicon.lookup[EDUCATION].length > 0, `lookup should contain ${EDUCATION}`);
assert.ok(lexicon.themeHints[COLLEGE_LIFE], `theme hint should contain ${COLLEGE_LIFE}`);
assert.ok(lexicon.anchorToThemes[STUDY], `anchorToThemes should contain ${STUDY}`);
assert.ok(lexicon.words.every((item) => item.word.length >= 2 && item.word.length <= 6), 'curated words should stay within length bounds');
assert.ok(
  Object.values(lexicon.lookup).every((bucket) => Array.isArray(bucket) && bucket.length <= 256),
  'lookup buckets should stay within cap'
);
assert.ok(lexicon.searchIndex, 'offline lexicon should include a compact search index');
assert.ok(lexicon.searchIndex.wordExact[HEALTH], `search index should include exact word ${HEALTH}`);
assert.ok(lexicon.searchIndex.wordPrefix[STUDY.slice(0, 2)], `search index should include prefix for ${STUDY}`);
assert.ok(lexicon.searchIndex.wordToken.health, 'search index should include English word token health');
assert.ok(lexicon.searchIndex.phraseToken.academic, 'search index should include phrase token academic');
assert.ok(
  lexicon.phrases.some((item) => item.phrase === 'academic achievement'),
  'phrase bank should retain common academic phrases'
);
assert.ok(
  lexicon.phrases.every((item) => !/is important in daily life\./i.test(item.example || '')),
  'phrase examples should not use the old generic daily-life template'
);
assert.ok(
  lexicon.phrases.some((item) => item.relatedTo.includes('health') && item.chinese === '\u5065\u5eb7\u751f\u6d3b\u77ed\u8bed'),
  'phrase bank should classify health collocations'
);
assert.ok(
  lexicon.words.some((item) => item.word === HEALTH && item.tags.includes('cet-theme')),
  'word bank should retain theme anchors'
);
assert.ok(
  lexicon.words.some((item) => item.word === '\u5c31\u4e1a' && item.tags.includes('cet-high-frequency')),
  'word bank should include CET high-frequency employment vocabulary'
);
assert.ok(
  lexicon.words.some((item) => item.word === ENVIRONMENT && item.tags.includes('cet-high-frequency')),
  'word bank should boost environment as CET high-frequency vocabulary'
);
assert.ok(
  lexicon.words.some((item) => item.word === ARTIFICIAL_INTELLIGENCE && item.tags.includes('cet-high-frequency')),
  'word bank should boost artificial intelligence as CET high-frequency vocabulary'
);
assert.ok(
  lexicon.words.some((item) => item.word === COLLEGE_LIFE && item.tags.includes('cet-high-frequency')),
  'word bank should include college life as an exact CET high-frequency input'
);
assert.ok(
  lexicon.phrases.some((item) => item.phrase === 'career planning' && item.source === 'cet-high-frequency'),
  'phrase bank should include CET high-frequency career phrases'
);
for (const phrase of ['campus life', 'college life', 'environmental awareness', 'green development', 'AI technology']) {
  assert.ok(
    lexicon.phrases.some((item) => item.phrase === phrase && item.source === 'cet-high-frequency'),
    `phrase bank should include CET high-frequency phrase: ${phrase}`
  );
}
assert.equal(
  lexicon.stats.sourceSummary.cetSupplementWords >= 50,
  true,
  'source summary should report CET supplemental words'
);
assert.equal(
  lexicon.stats.sourceSummary.cetSupplementPhrases >= 50,
  true,
  'source summary should report CET supplemental phrases'
);
assert.equal(
  lexicon.stats.sourceSummary.cetSixSubThemeThemes >= 5,
  true,
  'source summary should report CET-6 subtheme supplements'
);

for (const theme of [
  '\u5927\u5b66\u751f\u6d3b',
  '\u4eba\u5de5\u667a\u80fd',
  '\u73af\u5883\u4fdd\u62a4',
  '\u5fc3\u7406\u5065\u5eb7',
  '\u804c\u4e1a\u89c4\u5212'
]) {
  const plan = lexicon.subThemeSupplements[theme];
  assert.ok(plan, `subtheme supplements should include ${theme}`);
  assert.ok(plan.subThemes.length >= 3, `${theme} should include at least 3 subthemes`);

  for (const subTheme of plan.subThemes) {
    assert.ok(subTheme.words.length >= 5, `${theme}/${subTheme.title} should include at least 5 words`);
    assert.ok(subTheme.phrases.length >= 5, `${theme}/${subTheme.title} should include at least 5 phrases`);
    assert.ok(
      subTheme.words.every((item) => item.level === 'cet6') &&
        subTheme.phrases.every((item) => item.level === 'cet6'),
      `${theme}/${subTheme.title} should use CET-6 quality labels`
    );
  }
}

console.log(
  `PASS offline-dictionary-tests (words=${lexicon.stats.wordCount}, phrases=${lexicon.stats.phraseCount}, themes=${lexicon.stats.themeCount})`
);

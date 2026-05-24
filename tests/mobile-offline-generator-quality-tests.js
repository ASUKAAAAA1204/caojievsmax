const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const generatorSource = fs.readFileSync(
  path.join(root, 'apps', 'mobile', 'src', 'features', 'records', 'generator.ts'),
  'utf8'
);
const lexicon = require(path.join(
  root,
  'apps',
  'mobile',
  'src',
  'features',
  'records',
  'offline-lexicon.generated.json'
));
const { dictionary } = require(path.join(root, 'packages', 'domain', 'src'));

const requiredSamples = [
  { word: '\u5065\u5eb7', token: 'health' },
  { word: '\u6559\u80b2', token: 'education' },
  { word: '\u5b66\u4e60', token: 'study' },
  { word: '\u5de5\u4f5c', token: 'work' },
  { word: '\u65c5\u6e38', token: 'travel' },
  { word: '\u5927\u5b66\u751f\u6d3b', token: 'academic' },
  { word: '\u73af\u5883', token: 'environment' },
  { word: '\u4eba\u5de5\u667a\u80fd', token: 'technology' }
];

assert.ok(!generatorSource.includes("offline-lexicon.generated.json"), 'mobile generator should not import generated lexicon directly');
assert.ok(generatorSource.includes('listOfflinePhrases'), 'mobile generator should consume offline phrases through repository');
assert.ok(generatorSource.includes('\u77ed\u8bed\u642d\u914d'), 'mobile generator should expose a collocation group');
assert.ok(
  dictionary.rankGeneratorCandidates([
    { word: '\u5b66\u4e60', rank: 200, score: 420000, tags: ['cet-high-frequency'] },
    { word: '\u5b66\u4e60\u65b9\u6cd5', rank: 1000, score: 100000, tags: ['common'] }
  ], { query: '\u6559\u80b2', anchor: '\u5b66\u4e60' })[0].tags.includes('cet-high-frequency'),
  'domain generator ranking should boost CET high-frequency entries'
);
assert.ok(generatorSource.includes('getOfflineSubThemePlan'), 'mobile generator should consume CET-6 subtheme supplements through repository');
assert.ok(generatorSource.includes('buildSubThemeGroups'), 'mobile generator should build subtheme-first groups');
assert.ok(
  generatorSource.includes('selectGeneratorAnchor'),
  'mobile generator should delegate anchor selection to the domain helper'
);
assert.equal(
  dictionary.selectGeneratorAnchor({
    query: '\u5927\u5b66\u751f\u6d3b',
    themeHint: { anchor: '\u5b66\u4e60', category: '\u6821\u56ed\u6559\u80b2' },
    lookupWords(token) {
      const indexes = lexicon.lookup[token] || [];
      return indexes.map((index) => lexicon.words[index]).filter(Boolean);
    }
  }).anchor,
  '\u5927\u5b66\u751f\u6d3b',
  'domain anchor selection should prefer exact user input before theme anchors'
);

for (const sample of requiredSamples) {
  const hasLookupOrTheme = Array.isArray(lexicon.lookup[sample.word]) || Boolean(lexicon.themeHints[sample.word]);
  assert.ok(hasLookupOrTheme, `lexicon should support the sample input ${sample.word}`);
  assert.ok(
    lexicon.phrases.some((phrase) => phrase.relatedTo.includes(sample.token)),
    `phrase bank should support ${sample.word} through token ${sample.token}`
  );
}

const cetPhraseSamples = [
  'academic achievement',
  'mental health',
  'career planning',
  'environmental protection',
  'environmental awareness',
  'green development',
  'AI technology',
  'smart technology',
  'campus life',
  'college life',
  'cultural exchange'
];

for (const phrase of cetPhraseSamples) {
  assert.ok(
    lexicon.phrases.some((item) => item.phrase === phrase && item.source === 'cet-high-frequency'),
    `phrase bank should include CET high-frequency phrase: ${phrase}`
  );
}

for (const theme of ['\u5927\u5b66\u751f\u6d3b', '\u4eba\u5de5\u667a\u80fd', '\u73af\u5883\u4fdd\u62a4', '\u5fc3\u7406\u5065\u5eb7', '\u804c\u4e1a\u89c4\u5212']) {
  const plan = lexicon.subThemeSupplements[theme];
  assert.ok(plan, `mobile lexicon should include a CET-6 subtheme plan for ${theme}`);
  assert.ok(plan.subThemes.length >= 3, `${theme} should have at least three subthemes`);

  for (const subTheme of plan.subThemes) {
    assert.ok(subTheme.words.length >= 5, `${theme}/${subTheme.title} should have at least five words`);
    assert.ok(subTheme.phrases.length >= 5, `${theme}/${subTheme.title} should have at least five phrases`);
  }
}

console.log('PASS mobile-offline-generator-quality-tests');

const assert = require('node:assert/strict');

const { runAudit } = require('../scripts/audit-lexicon-product-quality');

const audit = runAudit({ writeReports: false });

assert.equal(
  audit.blocked.exactMatchCount,
  0,
  `blocked words must not be present in product lexicon: ${audit.blocked.exactMatches.map((item) => item.word).join(', ')}`
);

assert.equal(
  audit.blocked.glossMatchCount,
  0,
  `blocked gloss patterns must not be present: ${audit.blocked.glossMatches
    .map((item) => `${item.word}:${item.code}`)
    .join(', ')}`
);

assert.ok(
  audit.summary.categoryCoverageRatio >= audit.thresholds.minCategorizedRatio,
  `categorized word ratio too low: ${audit.summary.categorizedWords}/${audit.summary.wordCount}`
);

assert.ok(
  audit.summary.geoReferenceRatio <= audit.thresholds.maxGeoReferenceRatio,
  `geo reference ratio too high: ${audit.summary.geoReferenceCount}/${audit.summary.wordCount}`
);

assert.ok(
  audit.summary.properNounLikeRatio <= audit.thresholds.maxProperNounLikeRatio,
  `proper-noun-like ratio too high: ${audit.summary.properNounLikeCount}/${audit.summary.wordCount}`
);

const failedFixtures = audit.fixtures.filter((fixture) => !fixture.passed);
assert.equal(
  failedFixtures.length,
  0,
  `core fixture coverage failed: ${failedFixtures.map((fixture) => `${fixture.input}(${fixture.failures.join('|')})`).join('; ')}`
);

console.log('PASS lexicon-product-quality-tests');

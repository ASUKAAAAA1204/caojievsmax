const assert = require('node:assert/strict');
const path = require('node:path');

const domain = require('../packages/domain/src');
const lexicon = require(path.join(
  __dirname,
  '..',
  'apps',
  'mobile',
  'src',
  'features',
  'records',
  'offline-lexicon.generated.json'
));

const service = domain.dictionary.createDictionaryService(lexicon);

const HEALTH = '\u5065\u5eb7';
const STUDY = '\u5b66\u4e60';
const ENVIRONMENT = '\u73af\u5883';

assert.equal(service.normalizeDictionaryQuery(`  ${HEALTH}  `), HEALTH);
assert.equal(service.normalizeDictionaryQuery('  Academic   Achievement  '), 'academic achievement');
assert.equal(service.normalizeDictionaryQuery(''), '');

const health = service.lookupDictionaryEntry(HEALTH);
assert.ok(health, `exact lookup should find ${HEALTH}`);
assert.equal(health.word, HEALTH);
assert.ok(health.tags.includes('cet-theme') || health.tags.includes('cet-high-frequency'));

assert.equal(service.lookupDictionaryEntry('\u4e0d\u5b58\u5728\u7684\u8bcd\u6761'), null);
assert.deepEqual(service.lookupDictionaryEntries(''), []);

const studyResults = service.searchDictionaryEntries(STUDY, { limit: 8 });
assert.ok(studyResults.length > 0, `search should return results for ${STUDY}`);
assert.ok(studyResults.some((item) => item.word === STUDY));

const environmentResults = service.searchDictionaryEntries(ENVIRONMENT, { limit: 8 });
assert.ok(environmentResults.some((item) => item.word === ENVIRONMENT));

const academicPhrases = service.lookupPhrasesByQuery('academic', { limit: 10 });
assert.ok(
  academicPhrases.some((item) => item.phrase === 'academic achievement'),
  'phrase lookup should find academic achievement'
);

const sourceSummary = service.getDictionarySourceSummary();
assert.ok(sourceSummary.wordCount >= 13000, 'source summary should expose word count');
assert.ok(sourceSummary.phraseCount >= 4050, 'source summary should expose phrase count');
assert.ok(sourceSummary.sourceSummary.cetSupplementWords >= 50, 'source summary should retain CET supplement count');
assert.equal(sourceSummary.hasSearchIndex, true, 'dictionary service should detect generated search index');

console.log(
  `PASS dictionary-service-tests (words=${sourceSummary.wordCount}, phrases=${sourceSummary.phraseCount})`
);

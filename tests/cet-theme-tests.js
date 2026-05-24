const assert = require('node:assert/strict');
const { buildRecord } = require('../packages/domain/src/generator/generator-core');
const { CET_THEME_CATALOG } = require('../packages/domain/src/generator/cet-theme-catalog');

function countSynthetic(record) {
  return record.groups
    .flatMap((group) => group.relatedWords)
    .filter((item) => String(item.note || '').includes('保底结果')).length;
}

const failures = [];
let totalSynthetic = 0;
let worstSynthetic = 0;

CET_THEME_CATALOG.forEach(({ theme, anchor }) => {
  try {
    const record = buildRecord(theme);
    const words = record.groups.flatMap((group) => group.relatedWords.map((item) => item.word));
    const uniqueWords = new Set(words);
    const syntheticCount = countSynthetic(record);
    totalSynthetic += syntheticCount;
    worstSynthetic = Math.max(worstSynthetic, syntheticCount);

    const checks = [
      record.groups.length === 5,
      uniqueWords.size >= 12,
      syntheticCount <= 2,
      record.meta.matchedTheme === anchor || record.globalCenter.chinese === theme
    ];

    if (checks.some((item) => !item)) {
      failures.push({
        theme,
        anchor,
        matchedTheme: record.meta.matchedTheme,
        uniqueWords: uniqueWords.size,
        syntheticCount
      });
    }
  } catch (error) {
    failures.push({
      theme,
      anchor,
      error: error.message
    });
  }
});

assert.equal(CET_THEME_CATALOG.length >= 100, true, 'theme catalog should contain at least 100 themes');
assert.equal(totalSynthetic === 0, true, `all CET themes should avoid fallback terms, got totalSynthetic=${totalSynthetic}, worstSynthetic=${worstSynthetic}`);
assert.deepEqual(failures, [], `theme coverage failures: ${JSON.stringify(failures, null, 2)}`);

console.log(`PASS cet-theme-tests (${CET_THEME_CATALOG.length} themes)`);

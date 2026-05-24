const assert = require('node:assert/strict');
const { buildRecord } = require('../packages/domain/src/generator/generator-core');

function ensureGroupShape(record) {
  assert.equal(record.groups.length, 5, 'should always build 5 groups');

  const allWords = new Set();
  record.groups.forEach((group) => {
    assert.ok(group.groupCenter, 'group title should exist');
    assert.ok(group.relatedWords.length >= 4, 'each group should contain several items');

    group.relatedWords.forEach((item) => {
      assert.ok(item.word, 'word item should contain a visible word');
      allWords.add(item.word);
    });
  });

  assert.ok(allWords.size >= 12, 'record should contain enough unique related words');
}

const exactRecord = buildRecord('\u5065\u5eb7');
assert.equal(exactRecord.globalCenter.chinese, '\u5065\u5eb7');
assert.ok(exactRecord.globalCenter.english1.includes('jian4'), 'exact match should expose pinyin');
ensureGroupShape(exactRecord);

const educationRecord = buildRecord('\u6559\u80b2');
const educationWords = educationRecord.groups.flatMap((group) => group.relatedWords.map((item) => item.word));
assert.ok(!educationWords.includes('\u6559\u80b2\u5385'), 'institution-like noise should be filtered');
assert.ok(!educationWords.includes('\u6559\u80b2\u90e8'), 'department-like noise should be filtered');

const studyRecord = buildRecord('\u5b66\u4e60');
const studyWords = studyRecord.groups.flatMap((group) => group.relatedWords.map((item) => item.word));
assert.ok(!studyWords.includes('\u5b66\u4e60\u5f3a\u56fd'), 'platform-like noise should be filtered');

const fallbackRecord = buildRecord('\u5065\u5eb7\u529b');
assert.equal(fallbackRecord.globalCenter.chinese, '\u5065\u5eb7\u529b');
assert.ok(fallbackRecord.globalCenter.english2.includes('\u5065\u5eb7'), 'fallback mode should expose the anchor term');
ensureGroupShape(fallbackRecord);

console.log('PASS generator-tests');

const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');
const ts = require('../apps/mobile/node_modules/typescript');

const root = path.join(__dirname, '..');
const mobileSrc = path.join(root, 'apps', 'mobile', 'src');
const originalResolveFilename = Module._resolveFilename;

require.extensions['.ts'] = function loadTypeScript(module, filename) {
  const source = require('node:fs').readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: true,
      module: ts.ModuleKind.CommonJS,
      resolveJsonModule: true,
      target: ts.ScriptTarget.ES2020
    },
    fileName: filename
  });

  module._compile(output.outputText, filename);
};

Module._resolveFilename = function resolveWxwordtoolAliases(request, parent, isMain, options) {
  if (request === '@wxwordtool/domain') {
    return path.join(root, 'packages', 'domain', 'src', 'index.js');
  }

  if (request.startsWith('@/')) {
    return originalResolveFilename.call(
      this,
      path.join(mobileSrc, request.slice(2)),
      parent,
      isMain,
      options
    );
  }

  return originalResolveFilename.call(this, request, parent, isMain, options);
};

const { buildLocalPhraseRecord } = require(path.join(
  root,
  'apps',
  'mobile',
  'src',
  'features',
  'records',
  'generator.ts'
));
const { formatPhraseForDisplay, formatPinyinForDisplay, resolveWordDetail } = require(path.join(
  root,
  'apps',
  'mobile',
  'src',
  'features',
  'records',
  'word-detail.ts'
));

const COLLEGE_LIFE = '\u5927\u5b66\u751f\u6d3b';
const HEALTH = '\u5065\u5eb7';
const FINANCE_CIRCLE = '\u91d1\u878d\u754c';

const collegeLife = buildLocalPhraseRecord(COLLEGE_LIFE);
assert.equal(collegeLife.center.chinese, COLLEGE_LIFE);
assert.ok(collegeLife.center.hint.includes('\u79bb\u7ebf\u8bcd\u5178\u5df2\u63a5\u5165'), 'hint should be readable Chinese');
assert.ok(collegeLife.center.hint.includes('\u516d\u7ea7\u5b50\u4e3b\u9898'), 'subtheme records should mention CET-6 subthemes');
assert.ok(collegeLife.groups.length >= 3, 'subtheme record should contain at least three groups');

for (const group of collegeLife.groups.slice(0, 3)) {
  assert.ok(group.subThemes && group.subThemes.length === 1, 'each subtheme group should expose subtheme metadata');
  assert.ok(group.subThemes[0].words.length >= 5, 'each subtheme should include at least five words');
  assert.ok(group.subThemes[0].phrases.length >= 5, 'each subtheme should include at least five phrases');
}

const health = buildLocalPhraseRecord(HEALTH);
assert.equal(health.center.chinese, HEALTH);
assert.equal(health.meta.sourceMode, 'mobile-offline-lexicon');
assert.equal(health.meta.dictUsed, true);
assert.ok(health.groups.length >= 1, 'regular record should contain at least one non-empty group');
assert.ok(health.groups.every((group) => group.items.length > 0), 'regular record should not contain empty groups');
assert.ok(
  health.groups.flatMap((group) => group.items).some((item) => item.text && item.note),
  'regular record should contain populated phrase items'
);

const financeCircle = buildLocalPhraseRecord(FINANCE_CIRCLE);
assert.ok(financeCircle.groups.every((group) => group.items.length > 0), 'regular records should not expose empty groups');
assert.ok(
  financeCircle.groups.flatMap((group) => group.items).every((item) => item.pinyin !== 'offline' && item.pinyin !== 'offline-lexicon'),
  'generated records should not use offline placeholders as pinyin'
);
assert.ok(
  financeCircle.groups.flatMap((group) => group.items).some((item) => item.text === 'financial sector'),
  'finance records should include curated spaced finance phrases'
);
assert.equal(formatPinyinForDisplay('offline'), '', 'placeholder pinyin should be hidden instead of rendered');
assert.equal(formatPinyinForDisplay(''), '', 'missing pinyin should be hidden instead of rendered');

const financeWord = financeCircle.groups.flatMap((group) => group.items).find((item) => item.text === '\u91d1\u878d\u4e1a');
assert.ok(financeWord, 'finance records should include financial sector vocabulary');
const financeDetail = resolveWordDetail(financeCircle, {
  groupId: financeCircle.groups[0].id,
  itemId: financeWord.id,
  groupTitle: financeCircle.groups[0].title,
  item: financeWord,
  siblings: []
});
assert.equal(financeDetail.phonetic, 'jīn róng yè');
assert.ok(financeDetail.meaning.includes('\u91d1\u878d\u4e1a'), 'word detail should show Chinese meaning instead of English gloss');
const financePhrase = financeCircle.groups.flatMap((group) => group.items).find((item) => item.text === 'financial sector');
assert.ok(financePhrase.meaning.includes('\u91d1\u878d\u884c\u4e1a'), 'finance phrase should keep the specific Chinese phrase meaning');
const entrepreneurship = buildLocalPhraseRecord('\u521b\u4e1a');
const startBusiness = entrepreneurship.groups.flatMap((group) => group.items).find((item) => item.text === 'start a business');
assert.ok(startBusiness.meaning.includes('\u521b\u4e1a'), 'business phrase should explain start a business as entrepreneurship');
assert.equal(formatPhraseForDisplay('startabusiness'), 'start a business');
assert.equal(formatPhraseForDisplay('gettheshowontheroad'), 'get the show on the road');

console.log('PASS mobile-local-generator-behavior-tests');

const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');

const {
  CET_HIGH_FREQUENCY_WORDS,
  CET_HIGH_FREQUENCY_PHRASES
} = require('./cet-high-frequency-supplements');
const { CET_SIX_SUBTHEME_SUPPLEMENTS } = require('./cet-six-subtheme-supplements');

const root = path.join(__dirname, '..');
const lexiconPath = path.join(
  root,
  'apps',
  'mobile',
  'src',
  'features',
  'records',
  'offline-lexicon.generated.json'
);
const outputPath = path.join(root, 'reports', 'offline-lexicon-validation.csv');

const ITERATIONS = 20;

function readLexicon() {
  delete require.cache[require.resolve(lexiconPath)];
  return require(lexiconPath);
}

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function pushRow(rows, row) {
  rows.push([
    row.iteration,
    row.itemType,
    row.theme || '',
    row.subTheme || '',
    row.expected,
    row.status,
    row.detail,
    row.subThemeCount ?? '',
    row.wordItemCount ?? '',
    row.phraseItemCount ?? '',
    row.cet6WordCount ?? '',
    row.cet6PhraseCount ?? '',
    row.wordCount,
    row.phraseCount,
    row.themeCount
  ]);
}

function validateIteration(iteration) {
  const lexicon = readLexicon();
  const rows = [];
  const wordsByText = new Map(lexicon.words.map((item) => [item.word, item]));
  const phrasesByText = new Map(lexicon.phrases.map((item) => [item.phrase, item]));
  const wordDuplicates = lexicon.words.length - wordsByText.size;
  const phraseDuplicates = lexicon.phrases.length - phrasesByText.size;
  const badWords = lexicon.words.filter((item) => !item.word || !item.gloss || !Array.isArray(item.tags));
  const badPhrases = lexicon.phrases.filter(
    (item) => !item.phrase || !item.chinese || !Array.isArray(item.relatedTo) || item.relatedTo.length === 0
  );

  let missingVocabularyCount = 0;
  let missingPhraseCount = 0;
  let missingSubThemeCount = 0;
  let failedQualityCount = 0;
  let failedIntegrityCount = 0;

  const base = {
    iteration,
    wordCount: lexicon.stats.wordCount,
    phraseCount: lexicon.stats.phraseCount,
    themeCount: lexicon.stats.themeCount
  };

  for (const expectedWord of CET_HIGH_FREQUENCY_WORDS) {
    const item = wordsByText.get(expectedWord.word);
    const ok = Boolean(item && item.tags.includes('cet-high-frequency'));

    if (!ok) {
      missingVocabularyCount += 1;
    }

    pushRow(rows, {
      ...base,
      itemType: 'word',
      theme: '',
      subTheme: '',
      expected: expectedWord.word,
      status: ok ? 'pass' : 'missing',
      detail: ok ? `category=${item.category || ''}; tags=${item.tags.join('|')}` : 'missing cet-high-frequency word'
    });
  }

  for (const expectedPhrase of CET_HIGH_FREQUENCY_PHRASES) {
    const item = phrasesByText.get(expectedPhrase.phrase);
    const ok = Boolean(item && item.source === 'cet-high-frequency');

    if (!ok) {
      missingPhraseCount += 1;
    }

    pushRow(rows, {
      ...base,
      itemType: 'phrase',
      theme: '',
      subTheme: '',
      expected: expectedPhrase.phrase,
      status: ok ? 'pass' : 'missing',
      detail: ok ? `relatedTo=${item.relatedTo.join('|')}` : 'missing cet-high-frequency phrase'
    });
  }

  const subThemeSupplements = lexicon.subThemeSupplements || {};
  for (const expectedTheme of CET_SIX_SUBTHEME_SUPPLEMENTS) {
    const themeKeys = [expectedTheme.theme, ...(expectedTheme.aliases || [])];
    const plan = subThemeSupplements[expectedTheme.theme];
    const themePresent = Boolean(plan);

    if (!themePresent) {
      missingSubThemeCount += 1;
    }

    pushRow(rows, {
      ...base,
      itemType: 'subtheme-theme',
      theme: expectedTheme.theme,
      subTheme: '',
      expected: expectedTheme.theme,
      status: themePresent ? 'pass' : 'missing',
      detail: themePresent ? `subThemes=${plan.subThemes.length}; aliases=${themeKeys.slice(1).join('|')}` : 'missing subtheme plan',
      subThemeCount: plan?.subThemes?.length || 0
    });

    for (const alias of expectedTheme.aliases || []) {
      const aliasOk = subThemeSupplements[alias]?.theme === expectedTheme.theme;
      if (!aliasOk) {
        missingSubThemeCount += 1;
      }

      pushRow(rows, {
        ...base,
        itemType: 'subtheme-alias',
        theme: expectedTheme.theme,
        subTheme: '',
        expected: alias,
        status: aliasOk ? 'pass' : 'missing',
        detail: aliasOk ? `alias maps to ${expectedTheme.theme}` : 'missing subtheme alias mapping',
        subThemeCount: subThemeSupplements[alias]?.subThemes?.length || 0
      });
    }

    if (!themePresent) {
      continue;
    }

    const enoughSubThemes = plan.subThemes.length >= 3;
    if (!enoughSubThemes) {
      failedQualityCount += 1;
    }

    pushRow(rows, {
      ...base,
      itemType: 'subtheme-count',
      theme: expectedTheme.theme,
      subTheme: '',
      expected: 'at least 3 subthemes',
      status: enoughSubThemes ? 'pass' : 'fail',
      detail: `subThemes=${plan.subThemes.length}`,
      subThemeCount: plan.subThemes.length
    });

    for (const subTheme of plan.subThemes) {
      const wordTexts = subTheme.words.map((item) => item.text);
      const phraseTexts = subTheme.phrases.map((item) => item.text);
      const duplicateWords = wordTexts.length - new Set(wordTexts).size;
      const duplicatePhrases = phraseTexts.length - new Set(phraseTexts).size;
      const cet6WordCount = subTheme.words.filter((item) => item.level === 'cet6').length;
      const cet6PhraseCount = subTheme.phrases.filter((item) => item.level === 'cet6').length;
      const ok =
        subTheme.words.length >= 5 &&
        subTheme.phrases.length >= 5 &&
        cet6WordCount >= 5 &&
        cet6PhraseCount >= 5 &&
        duplicateWords === 0 &&
        duplicatePhrases === 0;

      if (!ok) {
        failedQualityCount += 1;
      }

      pushRow(rows, {
        ...base,
        itemType: 'subtheme-quality',
        theme: expectedTheme.theme,
        subTheme: subTheme.title,
        expected: '5 words and 5 phrases with CET-6 quality',
        status: ok ? 'pass' : 'fail',
        detail: `words=${subTheme.words.length}; phrases=${subTheme.phrases.length}; duplicateWords=${duplicateWords}; duplicatePhrases=${duplicatePhrases}`,
        subThemeCount: plan.subThemes.length,
        wordItemCount: subTheme.words.length,
        phraseItemCount: subTheme.phrases.length,
        cet6WordCount,
        cet6PhraseCount
      });
    }
  }

  const integrityChecks = [
    ['word-count-min', lexicon.stats.wordCount >= 15000, `wordCount=${lexicon.stats.wordCount}`],
    ['phrase-count-min', lexicon.stats.phraseCount >= 4050, `phraseCount=${lexicon.stats.phraseCount}`],
    ['theme-count-min', lexicon.stats.themeCount >= 100, `themeCount=${lexicon.stats.themeCount}`],
    ['word-duplicates', wordDuplicates === 0, `duplicates=${wordDuplicates}`],
    ['phrase-duplicates', phraseDuplicates === 0, `duplicates=${phraseDuplicates}`],
    ['bad-word-shape', badWords.length === 0, `badWords=${badWords.length}`],
    ['bad-phrase-shape', badPhrases.length === 0, `badPhrases=${badPhrases.length}`]
  ];

  for (const [name, ok, detail] of integrityChecks) {
    if (!ok) {
      failedIntegrityCount += 1;
    }

    pushRow(rows, {
      ...base,
      itemType: 'integrity',
      theme: '',
      subTheme: '',
      expected: name,
      status: ok ? 'pass' : 'fail',
      detail
    });
  }

  return {
    rows,
    summary: {
      iteration,
      missingVocabularyCount,
      missingPhraseCount,
      missingSubThemeCount,
      failedQualityCount,
      failedIntegrityCount,
      outputFingerprint: crypto
        .createHash('sha256')
        .update(JSON.stringify(lexicon.subThemeSupplements || {}))
        .digest('hex'),
      wordCount: lexicon.stats.wordCount,
      phraseCount: lexicon.stats.phraseCount,
      themeCount: lexicon.stats.themeCount
    }
  };
}

function main() {
  const header = [
    'iteration',
    'item_type',
    'theme',
    'sub_theme',
    'expected',
    'status',
    'detail',
    'sub_theme_count',
    'word_item_count',
    'phrase_item_count',
    'cet6_word_count',
    'cet6_phrase_count',
    'word_count',
    'phrase_count',
    'theme_count'
  ];
  const allRows = [header];
  const summaries = [];
  let cleanStreak = 0;
  let previousOutputFingerprint = '';

  for (let iteration = 1; iteration <= ITERATIONS; iteration += 1) {
    const result = validateIteration(iteration);
    const outputStable = !previousOutputFingerprint || previousOutputFingerprint === result.summary.outputFingerprint;

    result.rows.push([
      iteration,
      'output-stability',
      '',
      '',
      'no additions or drift compared with previous iteration',
      outputStable ? 'pass' : 'fail',
      previousOutputFingerprint ? `fingerprint=${result.summary.outputFingerprint}` : 'first iteration baseline',
      '',
      '',
      '',
      '',
      '',
      result.summary.wordCount,
      result.summary.phraseCount,
      result.summary.themeCount
    ]);

    allRows.push(...result.rows);
    summaries.push(result.summary);

    const clean =
      result.summary.missingVocabularyCount === 0 &&
      result.summary.missingPhraseCount === 0 &&
      result.summary.missingSubThemeCount === 0 &&
      result.summary.failedQualityCount === 0 &&
      result.summary.failedIntegrityCount === 0 &&
      outputStable;

    cleanStreak = clean ? cleanStreak + 1 : 0;

    if (!clean) {
      throw new Error(
        `iteration ${iteration} failed: missingVocabulary=${result.summary.missingVocabularyCount}, ` +
          `missingPhrases=${result.summary.missingPhraseCount}, ` +
          `missingSubThemes=${result.summary.missingSubThemeCount}, qualityFailures=${result.summary.failedQualityCount}, ` +
          `integrityFailures=${result.summary.failedIntegrityCount}, outputStable=${outputStable}`
      );
    }

    previousOutputFingerprint = result.summary.outputFingerprint;

    if (cleanStreak >= ITERATIONS) {
      break;
    }
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(
    outputPath,
    allRows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n',
    'utf8'
  );

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        cleanIterations: cleanStreak,
        output: outputPath,
        lastSummary: summaries[summaries.length - 1]
      },
      null,
      2
    )
  );
}

main();

const childProcess = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const reportsDir = path.join(root, 'reports');
const lexiconPath = path.join(root, 'apps', 'mobile', 'src', 'features', 'records', 'offline-lexicon.generated.json');
const outputCsvPath = path.join(reportsDir, 'all-output-quality-audit.csv');
const outputMarkdownPath = path.join(reportsDir, 'all-output-quality-audit.md');

const REQUIRED_REPORTS = [
  'mobile-output-quality-audit.csv',
  'mobile-output-quality-audit.md',
  'phrase-output-quality-audit.csv',
  'phrase-output-quality-audit.md',
  'offline-lexicon-validation.csv',
  'offline-lexicon-input-output-summary.csv',
  'offline-lexicon-input-output-summary.md',
  'uncommon-input-validation.csv',
  'uncommon-input-output-summary.csv',
  'uncommon-input-output-summary.md'
];

const OUTPUT_COMMANDS = [
  ['mobile-output-audit', ['scripts/audit-mobile-output-quality.js']],
  ['phrase-output-audit', ['scripts/audit-phrase-output-quality.js']],
  ['offline-lexicon-validation', ['scripts/validate-offline-lexicon-csv.js']],
  ['uncommon-input-validation', ['scripts/validate-uncommon-inputs-csv.js']],
  ['offline-summary', ['scripts/write-input-output-summary.js']]
];

const BAD_TEXT_PATTERNS = [
  ['replacement-char', /\uFFFD/],
  ['utf8-mojibake', /(?:锛|銆|绂荤|杈撳|鐭|鍏|涓婚|瑙勫|濯掍|鏁板)/],
  ['latin-mojibake', /(?:Ã.|Â.|â€|ï¼|å.|ç.|é.)/],
  ['debug-placeholder', /(?:offline-lexicon|offline\b|后接扩展|前接扩展|保底结果|离线补全结果|暂无短语)/i]
];

const HIGH_RISK_LOOKUPS = [
  ['金融界', 'finance'],
  ['金融业', 'financial'],
  ['创业', 'business'],
  ['大学生活', 'campus'],
  ['人工智能', 'artificial intelligence'],
  ['健康', 'health'],
  ['职业', 'career'],
  ['诚信', 'integrity'],
  ['环境', 'environment']
];

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function push(rows, area, target, status, code, detail, evidence = '') {
  rows.push({ area, target, status, code, detail, evidence });
}

function runOutputCommands(rows) {
  for (const [name, args] of OUTPUT_COMMANDS) {
    try {
      const stdout = childProcess.execFileSync(process.execPath, args, {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe']
      });
      push(rows, 'command', name, 'pass', 'command-pass', 'output command completed', stdout.trim().slice(0, 260));
    } catch (error) {
      const stderr = String(error.stderr || error.message || '').slice(0, 800);
      push(rows, 'command', name, 'fail', 'command-fail', 'output command failed', stderr);
    }
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (quoted) {
      if (char === '"' && next === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') {
      cell += char;
    }
  }

  if (cell || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  const header = rows.shift() || [];
  return rows.filter((current) => current.some((cellValue) => cellValue !== '')).map((current) =>
    header.reduce((record, key, index) => {
      record[key] = current[index] ?? '';
      return record;
    }, {})
  );
}

function readText(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function checkTextQuality(rows, relativePath, options = {}) {
  const text = readText(relativePath);
  const content = options.ignoreFilePaths ? text.replace(/[A-Z]:\\[^\n]+/gi, '') : text;
  let clean = true;

  for (const [code, pattern] of BAD_TEXT_PATTERNS) {
    if (pattern.test(content)) {
      clean = false;
      push(rows, 'file-text', relativePath, 'fail', code, 'file contains placeholder or mojibake text', content.match(pattern)?.[0] || '');
    }
  }

  if (clean) {
    push(rows, 'file-text', relativePath, 'pass', 'text-clean', 'file text passed strict placeholder/mojibake scan');
  }
}

function checkRequiredReports(rows) {
  for (const reportName of REQUIRED_REPORTS) {
    const reportPath = path.join(reportsDir, reportName);
    if (!fs.existsSync(reportPath)) {
      push(rows, 'report', reportName, 'fail', 'missing-report', 'required output report is missing');
      continue;
    }

    const stat = fs.statSync(reportPath);
    if (stat.size <= 0) {
      push(rows, 'report', reportName, 'fail', 'empty-report', 'required output report is empty');
      continue;
    }

    push(rows, 'report', reportName, 'pass', 'report-present', `report exists with ${stat.size} bytes`);
  }
}

function checkStatusCsv(rows, relativePath, allowedStatus = new Set(['pass', 'PASS'])) {
  const records = parseCsv(readText(relativePath));
  const statusKeys = ['status', 'Status'].filter((key) => records.some((record) => key in record));

  if (statusKeys.length === 0) {
    push(rows, 'csv-status', relativePath, 'fail', 'missing-status-column', 'CSV has no status column');
    return;
  }

  const statusKey = statusKeys[0];
  const failures = records.filter((record) => record[statusKey] && !allowedStatus.has(record[statusKey]));
  if (failures.length > 0) {
    push(
      rows,
      'csv-status',
      relativePath,
      'fail',
      'csv-failing-status',
      `CSV contains ${failures.length} non-pass statuses`,
      JSON.stringify(failures.slice(0, 3))
    );
    return;
  }

  push(rows, 'csv-status', relativePath, 'pass', 'csv-status-clean', `all ${records.length} status rows passed`);
}

function uniqueCount(values) {
  return new Set(values.filter(Boolean)).size;
}

function checkLexicon(rows) {
  delete require.cache[require.resolve(lexiconPath)];
  const lexicon = require(lexiconPath);
  const words = Array.isArray(lexicon.words) ? lexicon.words : [];
  const phrases = Array.isArray(lexicon.phrases) ? lexicon.phrases : [];
  const subThemeSupplements = lexicon.subThemeSupplements || {};

  const statsOk =
    lexicon.stats &&
    lexicon.stats.wordCount === words.length &&
    lexicon.stats.phraseCount === phrases.length &&
    lexicon.stats.themeCount >= 100;
  push(
    rows,
    'lexicon',
    'offline-lexicon.generated.json',
    statsOk ? 'pass' : 'fail',
    statsOk ? 'stats-consistent' : 'stats-mismatch',
    `stats words=${lexicon.stats?.wordCount}, phrases=${lexicon.stats?.phraseCount}, themes=${lexicon.stats?.themeCount}`
  );

  const duplicateWords = words.length - uniqueCount(words.map((word) => word.word));
  push(rows, 'lexicon', 'words', duplicateWords === 0 ? 'pass' : 'fail', 'duplicate-words', `duplicate word count=${duplicateWords}`);

  const duplicatePhrases = phrases.length - uniqueCount(phrases.map((phrase) => phrase.phrase));
  push(rows, 'lexicon', 'phrases', duplicatePhrases === 0 ? 'pass' : 'fail', 'duplicate-phrases', `duplicate phrase count=${duplicatePhrases}`);

  const badWordShape = words
    .slice(0, 1200)
    .filter((word) => !/^[\u3400-\u9fff]{2,6}$/.test(String(word.word || '')) || !word.pinyin || !word.gloss);
  push(
    rows,
    'lexicon',
    'top-1200-words',
    badWordShape.length === 0 ? 'pass' : 'fail',
    'bad-word-shape',
    `bad top word rows=${badWordShape.length}`,
    JSON.stringify(badWordShape.slice(0, 5))
  );

  const compactPhrases = phrases.filter((phrase) => /^[a-z]{12,}$/i.test(String(phrase.phrase || '')));
  push(
    rows,
    'lexicon',
    'phrases',
    compactPhrases.length === 0 ? 'pass' : 'fail',
    'compact-phrase',
    `compact phrase count=${compactPhrases.length}`,
    compactPhrases.slice(0, 5).map((item) => item.phrase).join('|')
  );

  const badPhraseShape = phrases.filter(
    (phrase) =>
      !/^[A-Za-z0-9][A-Za-z0-9' -]*$/.test(String(phrase.phrase || '')) ||
      !/\s/.test(String(phrase.phrase || '')) ||
      !phrase.chinese ||
      !Array.isArray(phrase.relatedTo) ||
      phrase.relatedTo.length === 0
  );
  push(
    rows,
    'lexicon',
    'phrases',
    badPhraseShape.length === 0 ? 'pass' : 'fail',
    'bad-phrase-shape',
    `bad phrase rows=${badPhraseShape.length}`,
    JSON.stringify(badPhraseShape.slice(0, 5))
  );

  for (const [input, plan] of Object.entries(subThemeSupplements)) {
    const badPlan =
      !plan ||
      !plan.theme ||
      !Array.isArray(plan.subThemes) ||
      plan.subThemes.length < 3 ||
      plan.subThemes.some(
        (subTheme) =>
          !subTheme.title ||
          !subTheme.reason ||
          !Array.isArray(subTheme.words) ||
          !Array.isArray(subTheme.phrases) ||
          subTheme.words.length < 5 ||
          subTheme.phrases.length < 5 ||
          uniqueCount(subTheme.words.map((item) => item.text)) !== subTheme.words.length ||
          uniqueCount(subTheme.phrases.map((item) => item.text)) !== subTheme.phrases.length ||
          subTheme.phrases.some((item) => !/\s/.test(String(item.text || '')))
      );

    if (badPlan) {
      push(rows, 'lexicon-subtheme', input, 'fail', 'bad-subtheme-plan', 'subtheme supplement does not meet strict output shape');
      return;
    }
  }

  push(rows, 'lexicon-subtheme', 'subThemeSupplements', 'pass', 'subtheme-plans-clean', `${Object.keys(subThemeSupplements).length} plans/aliases passed`);
}

function checkMobileAuditCsv(rows) {
  const records = parseCsv(readText('reports/mobile-output-quality-audit.csv'));
  const failing = records.filter((record) => record.status !== 'pass');
  push(
    rows,
    'mobile-output',
    'mobile-output-quality-audit.csv',
    failing.length === 0 ? 'pass' : 'fail',
    'mobile-audit-status',
    `failing mobile audit rows=${failing.length}`,
    JSON.stringify(failing.slice(0, 5))
  );

  const inputs = uniqueCount(records.map((record) => record.input));
  push(
    rows,
    'mobile-output',
    'mobile-output-quality-audit.csv',
    inputs >= 120 ? 'pass' : 'fail',
    'mobile-input-coverage',
    `mobile audit input count=${inputs}`
  );
}

function checkUncommonOutputCsv(rows) {
  const records = parseCsv(readText('reports/uncommon-input-output-summary.csv'));
  const badRows = records.filter(
    (record) =>
      !record.input ||
      !record.group ||
      !record.word ||
      /offline|保底|核心搭配|后接扩展|前接扩展|义项关联|同字关联/i.test(`${record.group} ${record.word} ${record.pinyin} ${record.note}`)
  );
  push(
    rows,
    'uncommon-output',
    'uncommon-input-output-summary.csv',
    badRows.length === 0 ? 'pass' : 'fail',
    'bad-uncommon-row',
    `bad uncommon output rows=${badRows.length}`,
    JSON.stringify(badRows.slice(0, 5))
  );

  const inputCount = uniqueCount(records.map((record) => record.input));
  push(
    rows,
    'uncommon-output',
    'uncommon-input-output-summary.csv',
    inputCount >= 42 ? 'pass' : 'fail',
    'uncommon-input-coverage',
    `uncommon input count=${inputCount}`
  );

  const duplicateNoteGroups = [];
  const byInputGroup = new Map();
  records.forEach((record) => {
    const key = `${record.input}__${record.group}`;
    if (!byInputGroup.has(key)) {
      byInputGroup.set(key, []);
    }
    byInputGroup.get(key).push(record);
  });

  byInputGroup.forEach((groupRows, key) => {
    const noteCount = uniqueCount(groupRows.map((record) => record.note));
    const wordCount = uniqueCount(groupRows.map((record) => record.word));
    const genericNoteRows = groupRows.filter((record) => /补充|补全结果|通用|高质量|主题表达|可用表达/.test(record.note));
    const noisyRows = groupRows.filter((record) => /文化城|酒桌文化|文化大革命|龙山文化|良渚文化|东巴文化|文化沙漠|文化荒漠/.test(record.word));

    if (wordCount >= 4 && (noteCount < groupRows.length || genericNoteRows.length > 0 || noisyRows.length > 0)) {
      duplicateNoteGroups.push({ key, noteCount, rowCount: groupRows.length, genericNoteRows: genericNoteRows.length, noisyRows: noisyRows.length });
    }
  });

  push(
    rows,
    'uncommon-output',
    'uncommon-input-output-summary.csv',
    duplicateNoteGroups.length === 0 ? 'pass' : 'fail',
    'uncommon-low-quality-notes',
    `groups with duplicate or generic notes=${duplicateNoteGroups.length}`,
    JSON.stringify(duplicateNoteGroups.slice(0, 8))
  );
}

function checkHighRiskLookups(rows) {
  delete require.cache[require.resolve(lexiconPath)];
  const lexicon = require(lexiconPath);
  const byWord = new Map(lexicon.words.map((word) => [word.word, word]));

  for (const [word, expectedGlossPart] of HIGH_RISK_LOOKUPS) {
    const entry = byWord.get(word);
    if (!entry) {
      push(rows, 'high-risk-lookup', word, 'fail', 'missing-high-risk-word', 'expected high-risk word is missing');
      continue;
    }

    const ok = Boolean(entry.pinyin) && (!expectedGlossPart || String(entry.gloss || '').toLowerCase().includes(String(expectedGlossPart).toLowerCase()));
    push(rows, 'high-risk-lookup', word, ok ? 'pass' : 'fail', ok ? 'lookup-present' : 'lookup-gloss-mismatch', `pinyin=${entry.pinyin}; gloss=${entry.gloss}`);
  }
}

function writeAudit(rows) {
  fs.mkdirSync(reportsDir, { recursive: true });
  const header = ['area', 'target', 'status', 'code', 'detail', 'evidence'];
  const csvRows = rows.map((row) => [row.area, row.target, row.status, row.code, row.detail, row.evidence]);
  fs.writeFileSync(outputCsvPath, [header, ...csvRows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n', 'utf8');

  const failures = rows.filter((row) => row.status !== 'pass');
  const lines = [
    '# All Output Quality Audit',
    '',
    `- Status: ${failures.length === 0 ? 'PASS' : 'FAIL'}`,
    `- Checks: ${rows.length}`,
    `- Issues: ${failures.length}`,
    `- CSV: ${outputCsvPath}`,
    ''
  ];

  if (failures.length > 0) {
    lines.push('## Issues', '', '| area | target | code | detail |', '| --- | --- | --- | --- |');
    failures.slice(0, 120).forEach((failure) => {
      lines.push(`| ${failure.area} | ${failure.target} | ${failure.code} | ${String(failure.detail).replace(/\|/g, '/')} |`);
    });
  }

  fs.writeFileSync(outputMarkdownPath, lines.join('\n') + '\n', 'utf8');

  return failures;
}

function main() {
  const rows = [];

  runOutputCommands(rows);
  checkRequiredReports(rows);
  checkStatusCsv(rows, 'reports/mobile-output-quality-audit.csv');
  checkStatusCsv(rows, 'reports/offline-lexicon-validation.csv');
  checkStatusCsv(rows, 'reports/uncommon-input-validation.csv');
  checkTextQuality(rows, 'reports/mobile-output-quality-audit.md', { ignoreFilePaths: true });
  checkTextQuality(rows, 'reports/offline-lexicon-input-output-summary.md');
  checkTextQuality(rows, 'reports/uncommon-input-output-summary.md');
  checkLexicon(rows);
  checkMobileAuditCsv(rows);
  checkUncommonOutputCsv(rows);
  checkHighRiskLookups(rows);

  const failures = writeAudit(rows);
  const result = {
    status: failures.length === 0 ? 'PASS' : 'FAIL',
    checks: rows.length,
    issues: failures.length,
    markdown: outputMarkdownPath,
    csv: outputCsvPath
  };

  console.log(JSON.stringify(result, null, 2));

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

main();

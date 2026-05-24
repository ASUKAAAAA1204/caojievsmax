const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const sourceCsvPath = path.join(root, 'reports', 'mobile-output-quality-audit.csv');
const outputCsvPath = path.join(root, 'reports', 'phrase-output-quality-audit.csv');
const outputMarkdownPath = path.join(root, 'reports', 'phrase-output-quality-audit.md');
const MIN_INPUT_COVERAGE = 120;
const MIN_PHRASE_ROW_COVERAGE = 800;

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  const header = rows.shift() || [];
  return rows
    .filter((currentRow) => currentRow.length === header.length)
    .map((currentRow) => Object.fromEntries(header.map((key, index) => [key, currentRow[index]])));
}

function chineseCharCount(value) {
  return String(value || '').match(/[\u3400-\u9fff]/g)?.length || 0;
}

function asciiLetterCount(value) {
  return String(value || '').match(/[a-z]/gi)?.length || 0;
}

function normalize(value) {
  return String(value || '').replace(/\s+/g, '').trim().toLowerCase();
}

function phraseWordCount(text) {
  return String(text || '').split(/[^a-zA-Z]+/).filter(Boolean).length;
}

function meaningUnits(value) {
  return String(value || '')
    .split(/[；;，,、。]+/)
    .map((unit) => unit.trim())
    .filter(Boolean);
}

function isFragmentedMeaning(value) {
  const units = meaningUnits(value);
  return units.length >= 2 && units.every((unit) => chineseCharCount(unit) <= 3);
}

function isPhraseRow(row) {
  return /^phrase-/.test(row.item_id || '') || /短语/.test(row.group || '');
}

function push(rows, source, issueCode, issueDetail, status = 'fail') {
  rows.push({
    input: source.input || '',
    group: source.group || '',
    itemId: source.item_id || '',
    phrase: source.text || '',
    meaning: source.meaning || '',
    note: source.note || '',
    issueCode,
    issueDetail,
    status
  });
}

function audit() {
  const records = parseCsv(fs.readFileSync(sourceCsvPath, 'utf8'));
  const phraseRows = records.filter(isPhraseRow);
  const auditRows = [];
  const issues = [];

  const byInput = new Map();
  const byInputGroup = new Map();
  phraseRows.forEach((row) => {
    const inputKey = row.input || '';
    const groupKey = `${row.input || ''}__${row.group || ''}`;
    if (!byInput.has(inputKey)) {
      byInput.set(inputKey, []);
    }
    if (!byInputGroup.has(groupKey)) {
      byInputGroup.set(groupKey, []);
    }
    byInput.get(inputKey).push(row);
    byInputGroup.get(groupKey).push(row);
  });

  if (byInput.size < MIN_INPUT_COVERAGE) {
    const row = { input: '__coverage__', group: 'phrases', text: '' };
    push(auditRows, row, 'phrase-input-coverage', `phrase input count is too low: ${byInput.size}`);
    issues.push(auditRows[auditRows.length - 1]);
  }

  if (phraseRows.length < MIN_PHRASE_ROW_COVERAGE) {
    const row = { input: '__coverage__', group: 'phrases', text: '' };
    push(auditRows, row, 'phrase-row-coverage', `phrase row count is too low: ${phraseRows.length}`);
    issues.push(auditRows[auditRows.length - 1]);
  }

  byInput.forEach((rows, input) => {
    if (rows.length < 5) {
      const row = { input, group: 'phrases', text: '' };
      push(auditRows, row, 'too-few-phrases-for-input', `input has only ${rows.length} phrase rows`);
      issues.push(auditRows[auditRows.length - 1]);
    }
  });

  byInputGroup.forEach((rows) => {
    const phraseCounts = new Map();
    const meaningCounts = new Map();
    const noteCounts = new Map();
    rows.forEach((row) => {
      phraseCounts.set(normalize(row.text), (phraseCounts.get(normalize(row.text)) || 0) + 1);
      meaningCounts.set(normalize(row.meaning), (meaningCounts.get(normalize(row.meaning)) || 0) + 1);
      noteCounts.set(normalize(row.note), (noteCounts.get(normalize(row.note)) || 0) + 1);
    });

    rows.forEach((row) => {
      const before = issues.length;
      const text = String(row.text || '');
      const meaning = String(row.meaning || '');
      const note = String(row.note || '');

      if (!/\s/.test(text) || phraseWordCount(text) < 2) {
        push(auditRows, row, 'phrase-spacing', 'English phrase must contain at least two readable words');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (!/\s/.test(text) && (/^[a-z]{10,}$/i.test(text) || /getthe|starta|sustainabledevelopment/i.test(text))) {
        push(auditRows, row, 'compact-phrase', 'phrase appears compacted or machine-joined');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (/^(attend|go to|skip|express)\s+/i.test(text)) {
        push(auditRows, row, 'low-quality-phrase-pattern', 'phrase uses a weak generated verb pattern');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (/\b(sth|sb)\b/i.test(text)) {
        push(auditRows, row, 'placeholder-token-in-phrase', 'phrase contains dictionary placeholder tokens');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (String(row.pinyin || '').trim()) {
        push(auditRows, row, 'phrase-pinyin-present', 'English phrase must not store pinyin');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (row.meaning_label !== '中文释义') {
        push(auditRows, row, 'phrase-meaning-label', 'phrase detail must use Chinese meaning label');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (chineseCharCount(meaning) < 4 || isFragmentedMeaning(meaning)) {
        push(auditRows, row, 'thin-phrase-meaning', 'phrase meaning is too short or only split keyword fragments');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (asciiLetterCount(meaning) > 0 || /主题相关表达|主题表达|offline|暂无/.test(`${meaning} ${note}`)) {
        push(auditRows, row, 'low-quality-phrase-meaning', 'phrase meaning or note contains English, placeholder, or generic wording');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if ((phraseCounts.get(normalize(text)) || 0) > 1) {
        push(auditRows, row, 'duplicate-phrase-in-group', 'phrase is repeated within the same input group');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (normalize(meaning) && (meaningCounts.get(normalize(meaning)) || 0) > 1) {
        push(auditRows, row, 'duplicate-phrase-meaning-in-group', 'phrase meaning is repeated within the same input group');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (normalize(note) && (noteCounts.get(normalize(note)) || 0) > 1) {
        push(auditRows, row, 'duplicate-phrase-note-in-group', 'phrase note is repeated within the same input group');
        issues.push(auditRows[auditRows.length - 1]);
      }

      if (before === issues.length) {
        push(auditRows, row, '', '', 'pass');
      }
    });
  });

  fs.mkdirSync(path.dirname(outputCsvPath), { recursive: true });
  const header = ['input', 'group', 'item_id', 'phrase', 'meaning', 'note', 'issue_code', 'issue_detail', 'status'];
  const csvRows = auditRows.map((row) => [
    row.input,
    row.group,
    row.itemId,
    row.phrase,
    row.meaning,
    row.note,
    row.issueCode,
    row.issueDetail,
    row.status
  ]);
  fs.writeFileSync(outputCsvPath, [header, ...csvRows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n', 'utf8');

  const markdown = [
    '# Phrase Output Quality Audit',
    '',
    `- Status: ${issues.length === 0 ? 'PASS' : 'FAIL'}`,
    `- Inputs checked: ${byInput.size}`,
    `- Phrase rows checked: ${phraseRows.length}`,
    `- Issues: ${issues.length}`,
    `- CSV: ${outputCsvPath}`,
    ''
  ].join('\n');
  fs.writeFileSync(outputMarkdownPath, markdown, 'utf8');

  const result = {
    status: issues.length === 0 ? 'PASS' : 'FAIL',
    inputs: byInput.size,
    phraseRows: phraseRows.length,
    issues: issues.length,
    markdown: outputMarkdownPath,
    csv: outputCsvPath
  };
  console.log(JSON.stringify(result, null, 2));

  if (issues.length > 0) {
    process.exitCode = 1;
  }
}

audit();

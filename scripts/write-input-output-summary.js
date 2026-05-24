const fs = require('node:fs');
const path = require('node:path');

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
const csvOutputPath = path.join(root, 'reports', 'offline-lexicon-input-output-summary.csv');
const markdownOutputPath = path.join(root, 'reports', 'offline-lexicon-input-output-summary.md');

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function writeCsv(plans) {
  const rows = [[
    'input_theme',
    'alias_inputs',
    'category',
    'sub_theme',
    'reason',
    'output_type',
    'output_index',
    'output_text',
    'level',
    'relation'
  ]];

  plans.forEach((plan) => {
    plan.subThemes.forEach((subTheme) => {
      subTheme.words.forEach((word, index) => {
        rows.push([
          plan.theme,
          plan.aliases.join('|'),
          plan.category,
          subTheme.title,
          subTheme.reason,
          'word',
          index + 1,
          word.text,
          word.level,
          word.relation
        ]);
      });

      subTheme.phrases.forEach((phrase, index) => {
        rows.push([
          plan.theme,
          plan.aliases.join('|'),
          plan.category,
          subTheme.title,
          subTheme.reason,
          'phrase',
          index + 1,
          phrase.text,
          phrase.level,
          phrase.relation
        ]);
      });
    });
  });

  fs.writeFileSync(csvOutputPath, rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n', 'utf8');
}

function writeMarkdown(plans, lexicon) {
  const lines = [
    '# 离线词库输入输出总结',
    '',
    `- 词库规模：${lexicon.stats.wordCount} 词，${lexicon.stats.phraseCount} 短语，${lexicon.stats.themeCount} 主题。`,
    `- 输出规则：每个输入主题输出至少 3 个子主题；每个子主题输出 5 个 CET-6 词语和 5 个 CET-6 短语。`,
    `- 覆盖主题：${plans.map((plan) => plan.theme).join('、')}。`,
    ''
  ];

  plans.forEach((plan) => {
    lines.push(`## 输入：${plan.theme}`);
    lines.push(`- 分类：${plan.category}`);
    lines.push(`- 别名输入：${plan.aliases.length > 0 ? plan.aliases.join('、') : '无'}`);
    lines.push('');

    plan.subThemes.forEach((subTheme) => {
      lines.push(`### 子主题：${subTheme.title}`);
      lines.push(`- 输出依据：${subTheme.reason}`);
      lines.push(`- 词语输出：${subTheme.words.map((word) => word.text).join('、')}`);
      lines.push(`- 短语输出：${subTheme.phrases.map((phrase) => phrase.text).join('；')}`);
      lines.push('');
    });
  });

  fs.writeFileSync(markdownOutputPath, lines.join('\n'), 'utf8');
}

function uniquePlans(subThemeSupplements) {
  const byTheme = new Map();

  Object.entries(subThemeSupplements).forEach(([input, plan]) => {
    if (!byTheme.has(plan.theme)) {
      byTheme.set(plan.theme, {
        ...plan,
        aliases: []
      });
    }

    if (input !== plan.theme) {
      byTheme.get(plan.theme).aliases.push(input);
    }
  });

  return Array.from(byTheme.values()).sort((left, right) => left.theme.localeCompare(right.theme, 'zh-Hans-CN'));
}

function main() {
  const lexicon = require(lexiconPath);
  const plans = uniquePlans(lexicon.subThemeSupplements || {});

  fs.mkdirSync(path.dirname(csvOutputPath), { recursive: true });
  writeCsv(plans);
  writeMarkdown(plans, lexicon);

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        themeCount: plans.length,
        csvOutput: csvOutputPath,
        markdownOutput: markdownOutputPath
      },
      null,
      2
    )
  );
}

main();

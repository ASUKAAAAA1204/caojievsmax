const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');

const ts = require('../apps/mobile/node_modules/typescript');

const root = path.join(__dirname, '..');
const mobileSrc = path.join(root, 'apps', 'mobile', 'src');
const outputCsvPath = path.join(root, 'reports', 'mobile-output-quality-audit.csv');
const outputMarkdownPath = path.join(root, 'reports', 'mobile-output-quality-audit.md');
const originalResolveFilename = Module._resolveFilename;

require.extensions['.ts'] = function loadTypeScript(module, filename) {
  const source = fs.readFileSync(filename, 'utf8');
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
    return originalResolveFilename.call(this, path.join(mobileSrc, request.slice(2)), parent, isMain, options);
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
const { formatPhraseForDisplay, resolveWordDetail } = require(path.join(
  root,
  'apps',
  'mobile',
  'src',
  'features',
  'records',
  'word-detail.ts'
));
const { CET_THEME_CATALOG } = require(path.join(root, 'packages', 'domain', 'src', 'generator', 'cet-theme-catalog.js'));

const MANUAL_AUDIT_QUERIES = [
  '金融界',
  '金融业',
  '创业',
  '就业',
  '职场压力',
  '远程办公',
  '人才竞争',
  '职业教育',
  '工作效率',
  '大学生活',
  '在线学习',
  '知识付费',
  '批判性思维',
  '拖延症',
  '人工智能',
  '算法偏见',
  '环境保护',
  '低碳生活',
  '生态文明',
  '节能减排',
  '心理健康',
  '情绪管理',
  '职业规划',
  '数字鸿沟',
  '网络安全',
  '网络谣言',
  '媒体素养',
  '数字素养',
  '公共卫生',
  '睡眠质量',
  '健康饮食',
  '运动习惯',
  '文化传播',
  '传统文化',
  '非遗保护',
  '文物保护',
  '文化交流',
  '人口老龄化',
  '社会公平',
  '代际沟通',
  '贫富差距',
  '公民意识',
  '规则意识',
  '学术诚信',
  '志愿服务',
  '时间管理',
  '隐私保护',
  '交通拥堵',
  '垃圾分类',
  '城市治理',
  '公共服务',
  '社会责任',
  '信息茧房',
  '算法推荐',
  '数字游民',
  '情绪劳动',
  '职业倦怠',
  '灵活就业',
  '绿色金融',
  '碳中和',
  '可持续消费',
  '城市韧性',
  '银发经济',
  '慢性病管理',
  '食品安全',
  '文化认同',
  '跨文化沟通',
  '社区治理',
  '公共安全',
  '平台经济',
  '数据隐私',
  '心理韧性'
];

const AUDIT_QUERIES = Array.from(
  new Set([
    ...CET_THEME_CATALOG.map((item) => item.theme),
    ...MANUAL_AUDIT_QUERIES
  ])
);

const LOW_QUALITY_TEXT = [
  '后接扩展',
  '前接扩展',
  '核心搭配',
  '场景讨论',
  '保底结果',
  '离线补全结果',
  '暂无短语',
  'CET-6 词汇',
  'CET-6 短语'
];

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function compact(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function normalizeText(value) {
  return String(value || '').replace(/\s+/g, '').trim().toLowerCase();
}

function hasChinese(value) {
  return /[\u3400-\u9fff]/.test(String(value || ''));
}

function asciiLetterCount(value) {
  return String(value || '').match(/[a-z]/gi)?.length || 0;
}

function chineseCharCount(value) {
  return String(value || '').match(/[\u3400-\u9fff]/g)?.length || 0;
}

function isPhraseItem(item) {
  return String(item.id || '').startsWith('phrase-');
}

function hasLowQualityText(value) {
  const text = String(value || '');
  return LOW_QUALITY_TEXT.some((marker) => text.includes(marker)) || /offline(?:-lexicon)?/i.test(text);
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function splitMeaningUnits(value) {
  return String(value || '')
    .replace(/[“”"'（）()]/g, '')
    .split(/[；;，,。：:、/]+/)
    .map((unit) => unit.trim())
    .filter(Boolean);
}

function hasSelfReferentialMeaning(text, meaning) {
  const normalizedText = normalizeText(text);
  const normalizedMeaning = normalizeText(meaning);
  if (!normalizedText || !normalizedMeaning || !/[\u3400-\u9fff]/.test(text)) {
    return false;
  }

  if (normalizedMeaning === normalizedText) {
    return true;
  }

  const exactSelfPattern = new RegExp(`^${escapeRegExp(normalizedText)}[：:；;，,、]?${escapeRegExp(normalizedText)}$`);
  if (exactSelfPattern.test(normalizedMeaning)) {
    return true;
  }

  const units = splitMeaningUnits(meaning).map(normalizeText);
  return units.length > 0 && units.every((unit) => unit === normalizedText);
}

function isTemplateOnlyMeaning(value) {
  const text = normalizeText(value);
  const raw = String(value || '');
  if (/适合.+场景的相关词汇|相关表达；适合|可用于补充.+层面的讨论角度/.test(raw)) {
    return true;
  }

  return [
    '主题表达',
    '主题相关表达',
    '相关词汇',
    '适合场景的相关词汇'
  ].includes(text);
}

function isThinPhraseMeaning(value) {
  const meaning = String(value || '').trim();
  if (!meaning) {
    return true;
  }

  if (chineseCharCount(meaning) < 4) {
    return true;
  }

  const units = splitMeaningUnits(meaning);
  return units.length === 1 && chineseCharCount(units[0]) <= 3;
}

const PHRASE_MEANING_TERMS = {
  academic: '学术',
  ability: '能力',
  abilities: '能力',
  accountability: '责任',
  achievement: '成果',
  adapt: '适应',
  adopt: '采用',
  ai: '人工智能',
  awareness: '意识',
  balance: '平衡',
  banking: '银行',
  behavior: '行为',
  belonging: '归属',
  bias: '偏见',
  business: '商业',
  campus: '校园',
  career: '职业',
  civilization: '文明',
  communication: '沟通',
  competence: '能力',
  competitive: '竞争',
  cultural: '文化',
  culture: '文化',
  data: '数据',
  demonstrate: '体现',
  develop: '发展',
  development: '发展',
  diet: '饮食',
  digital: '数字',
  divide: '鸿沟',
  ecological: '生态',
  education: '教育',
  efficiency: '效率',
  emotion: '情绪',
  employment: '就业',
  energy: '能源',
  environmental: '环境',
  entrepreneurship: '创业',
  ethical: '伦理',
  exercise: '运动',
  experience: '经验',
  fairness: '公平',
  finance: '金融',
  financial: '金融',
  goal: '目标',
  governance: '治理',
  green: '绿色',
  growth: '成长',
  habit: '习惯',
  health: '健康',
  healthy: '健康',
  heritage: '遗产',
  honesty: '诚实',
  industry: '行业',
  information: '信息',
  intelligent: '智能',
  intelligence: '智能',
  interpersonal: '人际',
  job: '工作',
  knowledge: '知识',
  learning: '学习',
  lifelong: '终身',
  lifestyle: '生活方式',
  management: '管理',
  mental: '心理',
  media: '媒体',
  mindset: '心态',
  network: '网络',
  opportunity: '机会',
  performance: '表现',
  personal: '个人',
  physical: '身体',
  planning: '规划',
  pollution: '污染',
  pressure: '压力',
  privacy: '隐私',
  productivity: '效率',
  professional: '职业',
  protect: '保护',
  protection: '保护',
  psychological: '心理',
  public: '公共',
  quality: '质量',
  regulation: '监管',
  resilience: '韧性',
  resources: '资源',
  responsibility: '责任',
  risk: '风险',
  rules: '规则',
  security: '安全',
  safety: '安全',
  sense: '责任感',
  service: '服务',
  skill: '技能',
  skills: '技能',
  smart: '智能',
  social: '社会',
  start: '创业',
  strategy: '策略',
  strategies: '策略',
  stress: '压力',
  structure: '结构',
  support: '支持',
  sustainable: '可持续',
  technological: '技术',
  technology: '技术',
  thinking: '思维',
  time: '时间',
  match: '匹配',
  requirements: '要求',
  traditional: '传统',
  travel: '旅行',
  take: '承担',
  tourist: '旅游',
  attraction: '景点',
  exchange: '交流',
  values: '价值',
  waste: '垃圾'
};

function stripAllowedEnglish(value, itemText) {
  return String(value || '')
    .replace(String(itemText || ''), '')
    .replace(/\bAI\b/g, '')
    .replace(/\bCET-?6\b/gi, '');
}

function englishTokens(value) {
  return String(value || '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);
}

function expectedPhraseMeanings(text) {
  return Array.from(new Set(englishTokens(text).map((token) => PHRASE_MEANING_TERMS[token]).filter(Boolean)));
}

function pushAuditRow(rows, row, issueCode, issueDetail, status = 'fail') {
  rows.push({
    input: row.input,
    group: row.group || '',
    itemId: row.itemId || '',
    text: row.text || '',
    pinyin: row.pinyin || '',
    displayPinyin: row.displayPinyin || '',
    meaningLabel: row.meaningLabel || '',
    meaning: row.meaning || '',
    note: row.note || '',
    issueCode,
    issueDetail,
    status
  });
}

function auditRecord(query, record, rows, issues) {
  if (!record.groups.length) {
    const row = { input: query, group: '', itemId: '', text: record.center.chinese, pinyin: record.center.pinyin };
    pushAuditRow(rows, row, 'empty-record', 'record has no groups');
    issues.push(rows[rows.length - 1]);
  }

  if (/offline(?:-lexicon)?/i.test(String(record.center.pinyin || ''))) {
    const row = { input: query, group: 'center', itemId: 'center', text: record.center.chinese, pinyin: record.center.pinyin };
    pushAuditRow(rows, row, 'placeholder-center-pinyin', 'center pinyin must not use offline placeholders');
    issues.push(rows[rows.length - 1]);
  }

  const titleCounts = new Map();
  record.groups.forEach((group) => titleCounts.set(group.title, (titleCounts.get(group.title) || 0) + 1));

  for (const group of record.groups) {
    if ((titleCounts.get(group.title) || 0) > 1) {
      const row = { input: query, group: group.title, itemId: group.id, text: group.title };
      pushAuditRow(rows, row, 'duplicate-group-title', 'group title is repeated in the same record');
      issues.push(rows[rows.length - 1]);
    }

    if (!group.items.length) {
      const row = { input: query, group: group.title, itemId: group.id, text: '' };
      pushAuditRow(rows, row, 'empty-group', 'group has no visible items');
      issues.push(rows[rows.length - 1]);
      continue;
    }

    const noteCounts = new Map();
    const meaningCounts = new Map();
    group.items.forEach((item) => {
      const noteKey = normalizeText(item.note);
      const meaningKey = normalizeText(item.meaning);
      if (noteKey) {
        noteCounts.set(noteKey, (noteCounts.get(noteKey) || 0) + 1);
      }
      if (meaningKey) {
        meaningCounts.set(meaningKey, (meaningCounts.get(meaningKey) || 0) + 1);
      }
    });

    for (const item of group.items) {
      const detail = resolveWordDetail(record, {
        groupId: group.id,
        itemId: item.id,
        groupTitle: group.title,
        item,
        siblings: group.items.filter((candidate) => candidate.id !== item.id)
      });
      const displayPhrase = isPhraseItem(item) ? formatPhraseForDisplay(item.text) : item.text;
      const baseRow = {
        input: query,
        group: group.title,
        itemId: item.id,
        text: item.text,
        pinyin: item.pinyin,
        displayPinyin: detail.phonetic,
        meaningLabel: detail.meaningLabel,
        meaning: detail.meaning,
        note: item.note
      };
      const beforeCount = issues.length;

      if (/offline(?:-lexicon)?/i.test(String(item.pinyin || ''))) {
        pushAuditRow(rows, baseRow, 'placeholder-item-pinyin', 'item pinyin must not use offline placeholders');
        issues.push(rows[rows.length - 1]);
      }

      if (!isPhraseItem(item) && item.relation !== 'subtheme' && /\d/.test(String(detail.phonetic || ''))) {
        pushAuditRow(rows, baseRow, 'raw-tone-number-pinyin', 'visible pinyin still contains tone numbers');
        issues.push(rows[rows.length - 1]);
      }

      if (/暂无|offline(?:-lexicon)?/i.test(String(detail.phonetic || ''))) {
        pushAuditRow(rows, baseRow, 'visible-placeholder-pinyin', 'visible pinyin must be hidden when no reliable pinyin exists');
        issues.push(rows[rows.length - 1]);
      }

      if (isPhraseItem(item) && /^[a-z]{10,}$/i.test(String(item.text || '')) && displayPhrase !== item.text) {
        pushAuditRow(rows, baseRow, 'compact-phrase-source', `phrase should be stored with spaces as "${displayPhrase}"`);
        issues.push(rows[rows.length - 1]);
      }

      if (isPhraseItem(item) && compact(displayPhrase) === compact(item.text) && /\s/.test(displayPhrase) && !/\s/.test(item.text)) {
        pushAuditRow(rows, baseRow, 'phrase-without-spaces', `visible phrase can be repaired to "${displayPhrase}" but source is compact`);
        issues.push(rows[rows.length - 1]);
      }

      if (detail.meaningLabel === '中文释义' && (!hasChinese(detail.meaning) || asciiLetterCount(detail.meaning) > chineseCharCount(detail.meaning))) {
        pushAuditRow(rows, baseRow, 'english-under-chinese-label', 'Chinese meaning label contains mostly English text');
        issues.push(rows[rows.length - 1]);
      }

      if (detail.meaningLabel !== '中文释义') {
        pushAuditRow(rows, baseRow, 'non-chinese-meaning-label', 'visible details must provide Chinese meaning for the Chinese UI');
        issues.push(rows[rows.length - 1]);
      }

      if (asciiLetterCount(stripAllowedEnglish(detail.meaning, item.text)) > 0) {
        pushAuditRow(rows, baseRow, 'english-in-visible-meaning', 'visible meaning must not contain untranslated English text');
        issues.push(rows[rows.length - 1]);
      }

      if (asciiLetterCount(stripAllowedEnglish(item.meaning, item.text)) > 0) {
        pushAuditRow(rows, baseRow, 'english-in-source-meaning', 'source item meaning must not contain untranslated English text');
        issues.push(rows[rows.length - 1]);
      }

      if (asciiLetterCount(stripAllowedEnglish(item.note, item.text)) > 0) {
        pushAuditRow(rows, baseRow, 'english-in-source-note', 'source item note must not contain untranslated English text');
        issues.push(rows[rows.length - 1]);
      }

      if (isPhraseItem(item) && asciiLetterCount(item.pinyin) > 0) {
        pushAuditRow(rows, baseRow, 'phrase-pinyin-present', 'English phrase items must not store text in the pinyin field');
        issues.push(rows[rows.length - 1]);
      }

      if (isPhraseItem(item)) {
        const expectedMeanings = expectedPhraseMeanings(item.text);
        if (expectedMeanings.length > 0 && !expectedMeanings.some((meaning) => detail.meaning.includes(meaning))) {
          pushAuditRow(
            rows,
            baseRow,
            'phrase-meaning-mismatch',
            `phrase meaning should include at least one related Chinese term: ${expectedMeanings.join('；')}`
          );
          issues.push(rows[rows.length - 1]);
        }
      }

      if (!String(detail.meaning || '').trim()) {
        pushAuditRow(rows, baseRow, 'empty-meaning', 'word detail meaning is empty');
        issues.push(rows[rows.length - 1]);
      }

      if (hasSelfReferentialMeaning(item.text, detail.meaning)) {
        pushAuditRow(rows, baseRow, 'self-referential-meaning', 'meaning must not repeat the item text as its only explanation');
        issues.push(rows[rows.length - 1]);
      }

      if (isTemplateOnlyMeaning(detail.meaning)) {
        pushAuditRow(rows, baseRow, 'template-only-meaning', 'meaning is only a generic template label');
        issues.push(rows[rows.length - 1]);
      }

      if (isPhraseItem(item) && isThinPhraseMeaning(detail.meaning)) {
        pushAuditRow(rows, baseRow, 'thin-phrase-meaning', 'phrase meaning is too short to explain the phrase');
        issues.push(rows[rows.length - 1]);
      }

      if (hasLowQualityText(item.note) || hasLowQualityText(detail.meaning)) {
        pushAuditRow(rows, baseRow, 'low-quality-description', 'note or meaning contains fallback/debug wording');
        issues.push(rows[rows.length - 1]);
      }

      if (normalizeText(item.note) && (noteCounts.get(normalizeText(item.note)) || 0) > 1) {
        pushAuditRow(rows, baseRow, 'duplicate-note', 'note is repeated inside the same group');
        issues.push(rows[rows.length - 1]);
      }

      if (normalizeText(item.meaning) && (meaningCounts.get(normalizeText(item.meaning)) || 0) > 1) {
        pushAuditRow(rows, baseRow, 'duplicate-meaning', 'meaning is repeated inside the same group');
        issues.push(rows[rows.length - 1]);
      }

      if (beforeCount === issues.length) {
        pushAuditRow(rows, baseRow, '', '', 'pass');
      }
    }
  }
}

function writeOutputs(rows, issues) {
  fs.mkdirSync(path.dirname(outputCsvPath), { recursive: true });

  const csvHeader = [
    'input',
    'group',
    'item_id',
    'text',
    'pinyin',
    'display_pinyin',
    'meaning_label',
    'meaning',
    'note',
    'issue_code',
    'issue_detail',
    'status'
  ];
  const csvRows = rows.map((row) => [
    row.input,
    row.group,
    row.itemId,
    row.text,
    row.pinyin,
    row.displayPinyin,
    row.meaningLabel,
    row.meaning,
    row.note,
    row.issueCode,
    row.issueDetail,
    row.status
  ]);
  fs.writeFileSync(outputCsvPath, [csvHeader, ...csvRows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n', 'utf8');

  const issueCounts = issues.reduce((counts, issue) => {
    counts.set(issue.issueCode, (counts.get(issue.issueCode) || 0) + 1);
    return counts;
  }, new Map());
  const summaryLines = [
    '# Mobile Output Quality Audit',
    '',
    `- Status: ${issues.length === 0 ? 'PASS' : 'FAIL'}`,
    `- Inputs checked: ${AUDIT_QUERIES.length}`,
    `- Rows checked: ${rows.filter((row) => row.status === 'pass').length}`,
    `- Issues: ${issues.length}`,
    `- CSV: ${outputCsvPath}`,
    ''
  ];

  if (issueCounts.size > 0) {
    summaryLines.push('## Issue Counts', '');
    Array.from(issueCounts.entries())
      .sort((left, right) => right[1] - left[1])
      .forEach(([code, count]) => summaryLines.push(`- ${code}: ${count}`));
    summaryLines.push('', '## First Issues', '', '| input | group | text | issue | detail |', '| --- | --- | --- | --- | --- |');
    issues.slice(0, 80).forEach((issue) => {
      summaryLines.push(
        `| ${issue.input} | ${issue.group} | ${String(issue.text).replace(/\|/g, '/')} | ${issue.issueCode} | ${String(issue.issueDetail).replace(/\|/g, '/')} |`
      );
    });
  }

  fs.writeFileSync(outputMarkdownPath, summaryLines.join('\n') + '\n', 'utf8');
}

function main() {
  const rows = [];
  const issues = [];

  for (const query of AUDIT_QUERIES) {
    const record = buildLocalPhraseRecord(query);
    auditRecord(query, record, rows, issues);
  }

  writeOutputs(rows, issues);

  const result = {
    status: issues.length === 0 ? 'PASS' : 'FAIL',
    inputs: AUDIT_QUERIES.length,
    rows: rows.length,
    issues: issues.length,
    markdown: outputMarkdownPath,
    csv: outputCsvPath
  };

  console.log(JSON.stringify(result, null, 2));

  if (issues.length > 0) {
    process.exitCode = 1;
  }
}

main();

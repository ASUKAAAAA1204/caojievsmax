const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const { buildRecord } = require('../packages/domain/src/generator/generator-core');

const root = path.join(__dirname, '..');
const validationOutputPath = path.join(root, 'reports', 'uncommon-input-validation.csv');
const summaryCsvOutputPath = path.join(root, 'reports', 'uncommon-input-output-summary.csv');
const summaryMarkdownOutputPath = path.join(root, 'reports', 'uncommon-input-output-summary.md');
const ITERATIONS = 20;

const UNCOMMON_INPUTS = [
  { input: '学术诚信', category: '校园教育', aspect: 'academic ethics' },
  { input: '知识付费', category: '校园教育', aspect: 'paid knowledge' },
  { input: '批判性思维', category: '个人成长', aspect: 'critical thinking' },
  { input: '拖延症', category: '个人成长', aspect: 'self-management' },
  { input: '数字鸿沟', category: '科技网络', aspect: 'digital inequality' },
  { input: '媒体素养', category: '科技网络', aspect: 'media literacy' },
  { input: '网络谣言', category: '科技网络', aspect: 'online information' },
  { input: '生态文明', category: '环境生态', aspect: 'ecological civilization' },
  { input: '节能减排', category: '环境生态', aspect: 'energy conservation' },
  { input: '公共卫生', category: '健康生活', aspect: 'public health' },
  { input: '睡眠质量', category: '健康生活', aspect: 'sleep quality' },
  { input: '远程办公', category: '就业职场', aspect: 'remote work' },
  { input: '人才竞争', category: '就业职场', aspect: 'talent competition' },
  { input: '非遗保护', category: '文化旅游', aspect: 'intangible heritage' },
  { input: '文化传播', category: '文化旅游', aspect: 'cultural communication' },
  { input: '文物保护', category: '文化旅游', aspect: 'cultural relics' },
  { input: '代际沟通', category: '社会议题', aspect: 'intergenerational communication' },
  { input: '人口老龄化', category: '社会议题', aspect: 'population aging' },
  { input: '贫富差距', category: '社会议题', aspect: 'wealth gap' },
  { input: '规则意识', category: '价值观念', aspect: 'rule awareness' },
  { input: '公民意识', category: '价值观念', aspect: 'civic awareness' },
  { input: '数字素养', category: '价值观念', aspect: 'digital literacy' },
  { input: '信息茧房', category: '科技网络', aspect: 'information cocoon' },
  { input: '算法推荐', category: '科技网络', aspect: 'algorithmic recommendation' },
  { input: '数字游民', category: '就业职场', aspect: 'digital nomad' },
  { input: '情绪劳动', category: '就业职场', aspect: 'emotional labor' },
  { input: '职业倦怠', category: '就业职场', aspect: 'burnout' },
  { input: '灵活就业', category: '就业职场', aspect: 'flexible employment' },
  { input: '绿色金融', category: '环境生态', aspect: 'green finance' },
  { input: '碳中和', category: '环境生态', aspect: 'carbon neutrality' },
  { input: '可持续消费', category: '环境生态', aspect: 'sustainable consumption' },
  { input: '城市韧性', category: '社会议题', aspect: 'urban resilience' },
  { input: '银发经济', category: '社会议题', aspect: 'silver economy' },
  { input: '慢性病管理', category: '健康生活', aspect: 'chronic disease management' },
  { input: '食品安全', category: '健康生活', aspect: 'food safety' },
  { input: '文化认同', category: '文化旅游', aspect: 'cultural identity' },
  { input: '跨文化沟通', category: '文化旅游', aspect: 'cross-cultural communication' },
  { input: '社区治理', category: '社会议题', aspect: 'community governance' },
  { input: '公共安全', category: '社会议题', aspect: 'public safety' },
  { input: '平台经济', category: '科技网络', aspect: 'platform economy' },
  { input: '数据隐私', category: '科技网络', aspect: 'data privacy' },
  { input: '心理韧性', category: '个人成长', aspect: 'psychological resilience' }
];

const LOW_QUALITY_GROUP_PATTERN = /核心搭配|后接扩展|前接扩展|义项关联|同字关联/;
const GENERIC_NOTE_PATTERN = /补充|保底|通用|高质量|主题表达|可用表达|offline/i;
const NOISY_WORD_PATTERN = /文化城|酒桌文化|文化大革命|龙山文化|良渚文化|东巴文化|文化沙漠|文化荒漠|办公室$|委员会$|集团$|公司$|日报$|时报$|电视台$/;
const MAX_PAIR_OVERLAP_RATIO = 0.65;

function csvCell(value) {
  const text = String(value ?? '');
  return `"${text.replace(/"/g, '""')}"`;
}

function uniqueCount(values) {
  return new Set(values.filter(Boolean)).size;
}

function normalizeForCompare(value) {
  return String(value || '').replace(/\s+/g, '').trim();
}

function wordOverlapRatio(leftRows, rightRows) {
  const left = new Set(leftRows.map((row) => row.word).filter(Boolean));
  const right = new Set(rightRows.map((row) => row.word).filter(Boolean));
  const smaller = Math.min(left.size, right.size);

  if (smaller === 0) {
    return 0;
  }

  let overlap = 0;
  left.forEach((word) => {
    if (right.has(word)) {
      overlap += 1;
    }
  });

  return overlap / smaller;
}

function flattenRecord(inputConfig, record) {
  return record.groups.flatMap((group, groupIndex) =>
    group.relatedWords.map((item, itemIndex) => ({
      input: inputConfig.input,
      category: inputConfig.category,
      aspect: inputConfig.aspect,
      exactMatch: record.meta.exactMatch,
      matchedTheme: record.meta.matchedTheme,
      groupIndex: groupIndex + 1,
      group: group.groupCenter,
      itemIndex: itemIndex + 1,
      word: item.word,
      pinyin: item.pinyin || '',
      note: item.note || ''
    }))
  );
}

function summarizeRecord(inputConfig, record) {
  const rows = flattenRecord(inputConfig, record);
  const words = rows.map((row) => row.word);
  const syntheticCount = rows.filter((row) => row.note.includes('保底结果')).length;
  const groups = record.groups.map((group) => group.groupCenter);
  const groupWordMinimum = Math.min(
    ...record.groups.map((group) => uniqueCount(group.relatedWords.map((item) => item.word)))
  );
  const normalizedNotes = rows.map((row) => normalizeForCompare(row.note));

  return {
    input: inputConfig.input,
    category: inputConfig.category,
    aspect: inputConfig.aspect,
    exactMatch: record.meta.exactMatch,
    matchedTheme: record.meta.matchedTheme,
    groupCount: record.groups.length,
    uniqueGroupCount: uniqueCount(groups),
    itemCount: rows.length,
    uniqueWordCount: new Set(words).size,
    groupWordMinimum,
    syntheticCount,
    genericNoteCount: rows.filter((row) => GENERIC_NOTE_PATTERN.test(`${row.group} ${row.note}`)).length,
    uniqueNoteCount: uniqueCount(normalizedNotes),
    lowQualityGroupCount: groups.filter((group) => LOW_QUALITY_GROUP_PATTERN.test(group)).length,
    noisyWordCount: rows.filter((row) => NOISY_WORD_PATTERN.test(row.word)).length,
    rows
  };
}

function validateRecord(summary) {
  const failures = [];

  if (summary.groupCount !== 5) {
    failures.push(`groupCount=${summary.groupCount}`);
  }
  if (summary.itemCount < 20) {
    failures.push(`itemCount=${summary.itemCount}`);
  }
  if (summary.uniqueWordCount < 20) {
    failures.push(`uniqueWordCount=${summary.uniqueWordCount}`);
  }
  if (summary.uniqueGroupCount !== summary.groupCount) {
    failures.push(`uniqueGroupCount=${summary.uniqueGroupCount}`);
  }
  if (summary.groupWordMinimum < 4) {
    failures.push(`groupWordMinimum=${summary.groupWordMinimum}`);
  }
  if (summary.syntheticCount > 0) {
    failures.push(`syntheticCount=${summary.syntheticCount}`);
  }
  if (summary.genericNoteCount > 0) {
    failures.push(`genericNoteCount=${summary.genericNoteCount}`);
  }
  if (summary.lowQualityGroupCount > 0) {
    failures.push(`lowQualityGroupCount=${summary.lowQualityGroupCount}`);
  }
  if (summary.noisyWordCount > 0) {
    failures.push(`noisyWordCount=${summary.noisyWordCount}`);
  }
  if (summary.uniqueNoteCount < summary.itemCount) {
    failures.push(`uniqueNoteCount=${summary.uniqueNoteCount}`);
  }

  return failures;
}

function collectSimilarityFailures(records) {
  const failuresByInput = new Map();

  function push(input, failure) {
    if (!failuresByInput.has(input)) {
      failuresByInput.set(input, []);
    }
    failuresByInput.get(input).push(failure);
  }

  for (let leftIndex = 0; leftIndex < records.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < records.length; rightIndex += 1) {
      const left = records[leftIndex];
      const right = records[rightIndex];
      const ratio = wordOverlapRatio(left.rows, right.rows);

      if (ratio > MAX_PAIR_OVERLAP_RATIO) {
        const detail = `overlapWith=${ratio.toFixed(2)}`;
        push(left.input, `${detail}:${right.input}`);
        push(right.input, `${detail}:${left.input}`);
      }
    }
  }

  return failuresByInput;
}

function runIteration(iteration) {
  const summaries = UNCOMMON_INPUTS.map((inputConfig) => {
    const record = buildRecord(inputConfig.input);
    return summarizeRecord(inputConfig, record);
  });
  const similarityFailures = collectSimilarityFailures(summaries);
  const records = summaries.map((summary) => {
    const failures = [...validateRecord(summary), ...(similarityFailures.get(summary.input) || [])];

    return {
      ...summary,
      iteration,
      status: failures.length === 0 ? 'pass' : 'fail',
      detail: failures.length === 0 ? 'stable diversified output' : failures.join('; ')
    };
  });

  const fingerprint = crypto
    .createHash('sha256')
    .update(
      JSON.stringify(
        records.map((record) => ({
          input: record.input,
          matchedTheme: record.matchedTheme,
          rows: record.rows.map((row) => [row.group, row.word, row.note])
        }))
      )
    )
    .digest('hex');

  return { records, fingerprint };
}

function writeValidationCsv(rows) {
  const header = [
    'iteration',
    'input',
    'category',
    'aspect',
    'status',
    'detail',
    'exact_match',
    'matched_theme',
    'group_count',
    'unique_group_count',
    'item_count',
    'unique_word_count',
    'group_word_minimum',
    'synthetic_count',
    'generic_note_count',
    'unique_note_count',
    'low_quality_group_count',
    'noisy_word_count',
    'fingerprint'
  ];

  fs.writeFileSync(
    validationOutputPath,
    [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n',
    'utf8'
  );
}

function writeSummaryCsv(records) {
  const header = [
    'input',
    'category',
    'aspect',
    'matched_theme',
    'group_index',
    'group',
    'item_index',
    'word',
    'pinyin',
    'note'
  ];
  const rows = records.flatMap((record) =>
    record.rows.map((row) => [
      row.input,
      row.category,
      row.aspect,
      row.matchedTheme,
      row.groupIndex,
      row.group,
      row.itemIndex,
      row.word,
      row.pinyin,
      row.note
    ])
  );

  fs.writeFileSync(
    summaryCsvOutputPath,
    [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n',
    'utf8'
  );
}

function writeSummaryMarkdown(records) {
  const lines = [
    '# 非常见输入输出总结',
    '',
    `- 输入数量：${records.length}`,
    '- 覆盖方向：校园教育、个人成长、科技网络、环境生态、健康生活、就业职场、文化旅游、社会议题、价值观念。',
    '- 输出规则：每个输入生成 5 组关联词，要求至少 20 个输出项、每组至少 4 个不重复词、无模板化说明、输入之间不过度相似。',
    ''
  ];

  records.forEach((record) => {
    lines.push(`## 输入：${record.input}`);
    lines.push(`- 分类：${record.category}`);
    lines.push(`- 方向：${record.aspect}`);
    lines.push(`- 命中锚点：${record.matchedTheme}`);
    lines.push(`- 输出统计：${record.groupCount} 组，${record.itemCount} 项，${record.uniqueWordCount} 个不重复词，${record.uniqueNoteCount} 条不重复说明`);
    lines.push('');

    record.rows.reduce((groups, row) => {
      if (!groups.has(row.group)) {
        groups.set(row.group, []);
      }
      groups.get(row.group).push(row.word);
      return groups;
    }, new Map()).forEach((words, group) => {
      lines.push(`- ${group}：${words.join('、')}`);
    });

    lines.push('');
  });

  fs.writeFileSync(summaryMarkdownOutputPath, lines.join('\n'), 'utf8');
}

function main() {
  fs.mkdirSync(path.dirname(validationOutputPath), { recursive: true });

  const validationRows = [];
  let cleanStreak = 0;
  let previousFingerprint = '';
  let lastRecords = [];
  let lastFingerprint = '';

  for (let iteration = 1; iteration <= ITERATIONS; iteration += 1) {
    const { records, fingerprint } = runIteration(iteration);
    const outputStable = !previousFingerprint || previousFingerprint === fingerprint;
    const failedRecords = records.filter((record) => record.status !== 'pass');

    records.forEach((record) => {
      validationRows.push([
        iteration,
        record.input,
        record.category,
        record.aspect,
        record.status,
        record.detail,
        record.exactMatch,
        record.matchedTheme,
        record.groupCount,
        record.uniqueGroupCount,
        record.itemCount,
        record.uniqueWordCount,
        record.groupWordMinimum,
        record.syntheticCount,
        record.genericNoteCount,
        record.uniqueNoteCount,
        record.lowQualityGroupCount,
        record.noisyWordCount,
        fingerprint
      ]);
    });

    validationRows.push([
      iteration,
      '__output_stability__',
      'all',
      'fingerprint',
      outputStable ? 'pass' : 'fail',
      previousFingerprint ? 'no additions, removals, or drift' : 'first iteration baseline',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      fingerprint
    ]);

    const clean = failedRecords.length === 0 && outputStable;
    cleanStreak = clean ? cleanStreak + 1 : 0;

    if (!clean) {
      writeValidationCsv(validationRows);
      throw new Error(
        `iteration ${iteration} failed: failedInputs=${failedRecords.map((record) => record.input).join('|')}, outputStable=${outputStable}`
      );
    }

    previousFingerprint = fingerprint;
    lastRecords = records;
    lastFingerprint = fingerprint;

    if (cleanStreak >= ITERATIONS) {
      break;
    }
  }

  writeValidationCsv(validationRows);
  writeSummaryCsv(lastRecords);
  writeSummaryMarkdown(lastRecords);

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        cleanIterations: cleanStreak,
        inputCount: UNCOMMON_INPUTS.length,
        fingerprint: lastFingerprint,
        validationOutput: validationOutputPath,
        summaryCsvOutput: summaryCsvOutputPath,
        summaryMarkdownOutput: summaryMarkdownOutputPath
      },
      null,
      2
    )
  );
}

main();

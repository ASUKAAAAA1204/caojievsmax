import {
  findPhraseByCompactText,
  lookupDictionaryEntry,
  lookupPhrasesByQuery,
  normalizeDictionaryQuery,
  type OfflineDictionaryPhrase,
  type OfflineDictionaryWord
} from '@/services/dictionary-service';
import type { PhraseItem, PhraseRecord } from './types';

const ANTONYM_SEEDS: Record<string, string[]> = {
  学习: ['工作', '休息', '停止'],
  发展: ['衰退', '停滞', '萎缩'],
  成功: ['失败', '受挫'],
  健康: ['疾病', '虚弱', '亚健康'],
  安全: ['危险', '风险', '威胁'],
  合作: ['竞争', '冲突', '对立'],
  开放: ['封闭', '保守', '限制'],
  创新: ['保守', '传统', '陈旧'],
  支持: ['反对', '阻止'],
  提升: ['下降', '降低'],
  高效: ['低效', '迟缓'],
  未来: ['过去', '从前'],
  积极: ['消极', '被动'],
  增加: ['减少', '下降'],
  减少: ['增加', '上升'],
  明确: ['模糊', '含糊'],
  简洁: ['冗长', '繁复'],
  真实: ['虚假', '失真'],
  稳定: ['波动', '动荡'],
  强调: ['弱化', '淡化']
};

const ENGLISH_GLOSS_PHRASES: Array<[RegExp, string]> = [
  [/banking circles|world of finance/i, '金融界；金融圈；金融行业从业群体'],
  [/financial sector|banking business/i, '金融业；银行业；金融行业'],
  [/public finance|government finance/i, '财政；公共财政'],
  [/artificial intelligence|\bAI\b/i, '人工智能'],
  [/environmental protection/i, '环境保护'],
  [/mental health/i, '心理健康'],
  [/career planning/i, '职业规划'],
  [/social media/i, '社交媒体'],
  [/low carbon/i, '低碳'],
  [/cultural exchange/i, '文化交流'],
  [/risk management/i, '风险管理'],
  [/financial regulation/i, '金融监管'],
  [/capital market/i, '资本市场']
];

const ENGLISH_GLOSS_TERMS: Record<string, string> = {
  academic: '学术',
  ability: '能力',
  abilities: '能力',
  activity: '活动',
  activities: '活动',
  accumulate: '积累',
  algorithm: '算法',
  business: '商业',
  banking: '银行业',
  campus: '校园',
  career: '职业',
  city: '城市',
  communication: '沟通',
  competence: '能力',
  competition: '竞争',
  competitive: '竞争',
  comprehensive: '综合',
  concurrent: '兼任',
  cooperation: '合作',
  course: '课程',
  counseling: '咨询辅导',
  culture: '文化',
  curriculum: '简历',
  data: '数据',
  develop: '发展',
  development: '发展',
  digital: '数字',
  duty: '责任',
  education: '教育',
  effective: '有效',
  effectively: '有效',
  employment: '就业',
  energy: '能源',
  environment: '环境',
  environmental: '环境',
  entrepreneurship: '创业',
  exercise: '运动',
  experience: '经验',
  finance: '金融',
  financial: '金融',
  fulfill: '履行',
  goal: '目标',
  green: '绿色环保',
  habit: '习惯',
  health: '健康',
  healthy: '健康',
  hygiene: '卫生',
  implement: '执行',
  implementation: '执行',
  innovation: '创新',
  information: '信息',
  interpersonal: '人际',
  internet: '互联网',
  job: '工作',
  knowledge: '知识',
  learning: '学习',
  live: '直播',
  manage: '管理',
  management: '管理',
  media: '媒体',
  network: '网络',
  overtime: '加班',
  payment: '支付',
  platform: '平台',
  pollution: '污染',
  post: '岗位',
  posts: '岗位',
  practical: '实践',
  privacy: '隐私',
  productivity: '效率',
  profession: '职业',
  professional: '职业',
  psychological: '心理',
  reading: '阅读',
  regulation: '监管',
  resilience: '韧性',
  responsibility: '责任',
  resume: '简历',
  salary: '薪资',
  safety: '安全',
  school: '学校',
  security: '安全',
  service: '服务',
  skill: '技能',
  skills: '技能',
  shopping: '购物',
  society: '社会',
  startup: '创业',
  stress: '压力',
  study: '学习',
  mature: '成长',
  grow: '成长',
  training: '培训',
  sustainable: '可持续',
  technology: '科技',
  teamwork: '团队协作',
  time: '时间',
  tool: '工具',
  tourism: '旅游',
  travel: '旅行',
  video: '视频',
  work: '工作',
  writing: '写作'
};

const PINYIN_TONE_MARKS: Record<string, string[]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  v: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ']
};

export type WordEntryLocation = {
  groupId: string;
  itemId: string;
};

export type WordEntryHandle = {
  groupId: string;
  itemId: string;
  groupTitle: string;
  item: PhraseItem;
  siblings: PhraseItem[];
};

export type WordDetailViewModel = {
  title: string;
  phonetic: string;
  meaning: string;
  levelLabel: string;
  sourceLabel: string;
  synonyms: string[];
  antonyms: string[];
  expressions: string[];
  notes: string[];
  meaningLabel: '中文释义' | '英文释义';
};

function normalizeText(text: string): string {
  return normalizeDictionaryQuery(text).replace(/\s+/g, '');
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  values.forEach((value) => {
    const displayValue = String(value || '').trim();
    const key = normalizeText(displayValue);
    if (!displayValue || !key || seen.has(key)) {
      return;
    }

    seen.add(key);
    result.push(displayValue);
  });

  return result;
}

function splitMeaningSegments(text: string): string[] {
  return unique(
    String(text || '')
      .split(/[；;。.\n]/)
      .map((part) => part.trim())
      .filter(Boolean)
  );
}

function hasChinese(text: string): boolean {
  return /[\u3400-\u9fff]/.test(text);
}

function isReadableChineseMeaning(text: string): boolean {
  const value = String(text || '').trim();
  if (!hasChinese(value)) {
    return false;
  }

  const asciiLetters = value.match(/[a-z]/gi)?.length || 0;
  const chineseChars = value.match(/[\u3400-\u9fff]/g)?.length || 0;
  return asciiLetters === 0 || chineseChars >= asciiLetters;
}

function isLowQualityPlaceholder(text: string): boolean {
  const value = String(text || '').trim().toLowerCase();
  return !value || value === 'offline' || value === 'offline-lexicon' || /^cet-6\s/.test(value);
}

export function formatPhraseForDisplay(value: string): string {
  const raw = String(value || '').trim();
  const compactMatch = findPhraseByCompactText(raw);
  if (compactMatch) {
    return compactMatch.phrase;
  }

  const phrase = lookupPhrasesByQuery(raw, { limit: 20 }).find((candidate: OfflineDictionaryPhrase) => {
    const left = normalizeText(candidate.phrase);
    const right = normalizeText(raw);
    return left === right;
  });

  if (phrase) {
    return phrase.phrase;
  }

  return raw;
}

function translateGlossToChinese(gloss: string): string {
  const raw = String(gloss || '').trim();
  if (!raw) {
    return '';
  }

  if (isReadableChineseMeaning(raw)) {
    return raw;
  }

  const matched = ENGLISH_GLOSS_PHRASES.find(([pattern]) => pattern.test(raw));
  if (matched) {
    return matched[1];
  }

  const translatedTerms = tokenizeEnglishGloss(raw)
    .map((token) => ENGLISH_GLOSS_TERMS[token])
    .filter(Boolean);
  const uniqueTerms = Array.from(new Set(translatedTerms));

  if (uniqueTerms.length >= 1) {
    return uniqueTerms.slice(0, 4).join('；');
  }

  return '';
}

function tokenizeEnglishGloss(value: string): string[] {
  return String(value || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .split(/[^a-z]+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);
}

function markTone(syllable: string, tone: number): string {
  const normalized = syllable.replace(/u:/g, 'v').replace(/ü/g, 'v');
  if (tone < 1 || tone > 4) {
    return normalized.replace(/v/g, 'ü');
  }

  const candidates = ['a', 'e', 'ou'];
  let toneIndex = -1;
  const ouIndex = normalized.indexOf('ou');
  if (ouIndex >= 0) {
    toneIndex = ouIndex;
  } else {
    for (const vowel of candidates.slice(0, 2)) {
      const index = normalized.indexOf(vowel);
      if (index >= 0) {
        toneIndex = index;
        break;
      }
    }
  }

  if (toneIndex < 0) {
    for (let index = normalized.length - 1; index >= 0; index -= 1) {
      if ('aeiouv'.includes(normalized[index])) {
        toneIndex = index;
        break;
      }
    }
  }

  if (toneIndex < 0) {
    return normalized.replace(/v/g, 'ü');
  }

  const vowel = normalized[toneIndex];
  const marked = PINYIN_TONE_MARKS[vowel]?.[tone - 1] || vowel;
  return `${normalized.slice(0, toneIndex)}${marked}${normalized.slice(toneIndex + 1)}`.replace(/v/g, 'ü');
}

export function formatPinyinForDisplay(pinyin: string): string {
  const raw = String(pinyin || '').trim();
  if (isLowQualityPlaceholder(raw)) {
    return '';
  }

  return raw
    .split(/\s+/)
    .map((syllable) => {
      const match = syllable.match(/^([a-zü:]+)([1-5])$/i);
      if (!match) {
        return syllable;
      }

      return markTone(match[1].toLowerCase(), Number(match[2]));
    })
    .join(' ');
}

function getLevelLabel(item: PhraseItem, lexiconEntry: OfflineDictionaryWord | null): string {
  if (item.level === 'cet6') {
    return 'CET-6';
  }

  if (item.level === 'cet4') {
    return 'CET-4';
  }

  if (item.level === 'advanced') {
    return 'Advanced';
  }

  if (item.level === 'common') {
    return '常用词';
  }

  if (lexiconEntry?.tags?.includes('cet-high-frequency')) {
    return 'CET 高频';
  }

  if (lexiconEntry?.tags?.includes('cet-theme')) {
    return 'CET 主题词';
  }

  return lexiconEntry ? '常用词' : '离线补全';
}

function getMeaning(item: PhraseItem, lexiconEntry: OfflineDictionaryWord | null): { label: '中文释义' | '英文释义'; value: string } {
  const candidates = [item.meaning || '', lexiconEntry?.gloss || '', item.note || ''];
  const chinese = candidates.find((candidate) => isReadableChineseMeaning(candidate) && !isLowQualityPlaceholder(candidate));
  if (chinese) {
    return {
      label: '中文释义',
      value: chinese
    };
  }

  const translated = candidates
    .map((candidate) => translateGlossToChinese(candidate))
    .find((candidate) => candidate && hasChinese(candidate));

  if (translated) {
    return {
      label: '中文释义',
      value: translated
    };
  }

  const english = candidates.find((candidate) => candidate && !isLowQualityPlaceholder(candidate)) || '';
  if (english) {
    return {
      label: '英文释义',
      value: english
    };
  }

  return {
    label: '中文释义',
    value: `与“${item.text}”相关的词语或概念`
  };
}

function collectGroupEntries(record: PhraseRecord, groupId: string): PhraseItem[] {
  const group = record.groups.find((currentGroup) => currentGroup.id === groupId);
  return group?.items || [];
}

function getSourceLabel(item: PhraseItem, lexiconEntry: OfflineDictionaryWord | null): string {
  if (item.relation === 'subtheme') {
    return '子主题词';
  }

  if (lexiconEntry?.category) {
    return lexiconEntry.category;
  }

  return '离线词条';
}

function buildSynonyms(record: PhraseRecord, item: PhraseItem, groupId: string): string[] {
  const groupItems = collectGroupEntries(record, groupId);
  const sameGroupWords = groupItems
    .filter((candidate) => candidate.id !== item.id && candidate.text !== item.text)
    .filter((candidate) => candidate.id.startsWith('word-') || candidate.level || candidate.relation === 'subtheme')
    .map((candidate) => candidate.text);

  const recordWords = record.groups
    .flatMap((group) => group.items)
    .filter((candidate) => candidate.id !== item.id && candidate.text !== item.text)
    .filter((candidate) => !candidate.id.startsWith('phrase-'))
    .map((candidate) => candidate.text);

  return unique([...sameGroupWords, ...recordWords]).slice(0, 5);
}

function buildAntonyms(item: PhraseItem): string[] {
  const seed = ANTONYM_SEEDS[normalizeText(item.text)];
  if (seed) {
    return unique(seed).slice(0, 5);
  }

  if (item.level === 'cet6') {
    return ['对立表达', '相反概念'];
  }

  return [];
}

function buildExpressions(record: PhraseRecord, groupId: string, item: PhraseItem): string[] {
  const groupItems = collectGroupEntries(record, groupId);
  const phrases = groupItems
    .filter((candidate) => candidate.id.startsWith('phrase-') && candidate.id !== item.id)
    .map((candidate) => formatPhraseForDisplay(candidate.text));

  if (phrases.length > 0) {
    return unique(phrases).slice(0, 5);
  }

  const broaderPhrases = record.groups
    .flatMap((group) => group.items)
    .filter((candidate) => candidate.id.startsWith('phrase-') && candidate.id !== item.id)
    .map((candidate) => formatPhraseForDisplay(candidate.text));

  return unique(broaderPhrases).slice(0, 5);
}

function buildNotes(record: PhraseRecord, item: PhraseItem, groupId: string, lexiconEntry: OfflineDictionaryWord | null): string[] {
  const notes = [
    item.note,
    item.meaning || '',
    lexiconEntry?.gloss || '',
    `来源：${record.center.chinese}`,
    `主题：${record.meta.matchedTheme || '未标注'}`
  ];

  return unique(notes);
}

export function findRecordWord(record: PhraseRecord, location: WordEntryLocation): WordEntryHandle | null {
  const group = record.groups.find((currentGroup) => currentGroup.id === location.groupId);
  if (!group) {
    return null;
  }

  const item = group.items.find((currentItem) => currentItem.id === location.itemId);
  if (!item) {
    return null;
  }

  return {
    groupId: group.id,
    itemId: item.id,
    groupTitle: group.title,
    item,
    siblings: group.items.filter((candidate) => candidate.id !== item.id)
  };
}

export function parseWordLocation(value: string | string[] | undefined): WordEntryLocation | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw) {
    return null;
  }

  const [groupId, itemId] = raw.split('__');
  if (!groupId || !itemId) {
    return null;
  }

  return {
    groupId,
    itemId
  };
}

export function buildWordLocation(groupId: string, itemId: string): string {
  return `${groupId}__${itemId}`;
}

export function resolveWordDetail(record: PhraseRecord, handle: WordEntryHandle): WordDetailViewModel {
  const lexiconEntry = lookupDictionaryEntry(handle.item.text);
  const synonyms = buildSynonyms(record, handle.item, handle.groupId);
  const antonyms = buildAntonyms(handle.item);
  const expressions = buildExpressions(record, handle.groupId, handle.item);
  const notes = buildNotes(record, handle.item, handle.groupId, lexiconEntry);
  const meaning = getMeaning(handle.item, lexiconEntry);

  return {
    title: handle.item.text,
    phonetic: formatPinyinForDisplay(handle.item.pinyin || lexiconEntry?.pinyin || ''),
    meaning: meaning.value,
    meaningLabel: meaning.label,
    levelLabel: getLevelLabel(handle.item, lexiconEntry),
    sourceLabel: getSourceLabel(handle.item, lexiconEntry),
    synonyms,
    antonyms,
    expressions,
    notes
  };
}

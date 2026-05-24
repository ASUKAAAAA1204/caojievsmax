import {
  getOfflineCategorySupplementGroups,
  getOfflineDictionaryStats,
  getOfflineSubThemePlan,
  getOfflineThemeHint,
  listOfflinePhrases,
  lookupOfflineWords,
  type OfflineLexiconPhrase,
  type OfflineLexiconWord,
  type SubThemeLexiconPlan,
  type ThemeHint
} from '@/storage/offline-dictionary-repository';
import type { PhraseGroup, PhraseItem, PhraseRecord } from './types';

const domain = require('@wxwordtool/domain');
const {
  buildGeneratorCandidateTokens,
  countSharedCharacters,
  rankDictionaryPhrases,
  rankGeneratorCandidates,
  selectGeneratorAnchor,
  tokenizeEnglishText
} = domain.dictionary;

type RankedDictionaryPhrase = {
  phrase: OfflineLexiconPhrase;
  index: number;
  score: number;
};

const offlinePhrases = listOfflinePhrases();
const offlineDictionaryStats = getOfflineDictionaryStats();

const DEFAULT_GROUP_BLUEPRINTS = [
  { title: '核心词汇', affixes: ['相关', '表达', '主题', '意义'], position: 'suffix' as const, notePrefix: '核心关联' },
  { title: '领域延伸', affixes: ['方法', '实践', '应用', '管理'], position: 'suffix' as const, notePrefix: '领域延伸' },
  { title: '场景应用', affixes: ['全面', '长期', '日常', '系统'], position: 'prefix' as const, notePrefix: '场景应用' },
  { title: '观点表达', affixes: ['场景', '问题', '经验', '案例'], position: 'suffix' as const, notePrefix: '观点表达' }
];

const ENGLISH_STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'over',
  'under',
  'get',
  'make',
  'use'
]);

const GENERATED_MEANING_TERMS: Record<string, string> = {
  academic: '学术',
  ability: '能力',
  abilities: '能力',
  accountability: '责任归属',
  achievement: '学习成果',
  accumulate: '积累',
  adapt: '适应',
  adaptability: '适应能力',
  adopt: '采用',
  adjust: '调节',
  aging: '老龄化',
  ai: '人工智能',
  algorithmic: '算法',
  analyze: '分析',
  automated: '自动化',
  awareness: '意识',
  balance: '平衡',
  banking: '银行业',
  behavior: '行为',
  belonging: '归属感',
  bias: '偏见',
  business: '商业',
  campus: '校园',
  capital: '资本',
  career: '职业',
  civilization: '文明',
  clarify: '明确',
  communication: '沟通',
  competence: '能力',
  competitive: '竞争优势',
  comprehensive: '综合能力',
  confidence: '自信',
  congestion: '拥堵',
  conserve: '节约',
  consumption: '消费',
  cooperation: '合作',
  counseling: '咨询辅导',
  critical: '批判性',
  cultural: '文化',
  culture: '文化',
  daily: '日常',
  data: '数据',
  demonstrate: '体现',
  develop: '发展',
  development: '发展',
  diet: '饮食',
  digital: '数字',
  divide: '鸿沟',
  ecological: '生态',
  economy: '经济',
  edge: '优势',
  education: '教育',
  effectively: '有效',
  efficiency: '效率',
  enhance: '提升',
  emotion: '情绪',
  emotional: '情绪',
  employment: '就业',
  energy: '能源',
  environmental: '环境',
  entrepreneurship: '创业',
  ethical: '伦理',
  execution: '执行',
  exercise: '运动',
  experience: '经验',
  face: '面对',
  fairness: '公平',
  family: '家庭',
  finance: '金融',
  financial: '金融',
  future: '未来',
  follow: '关注',
  fulfill: '履行',
  goal: '目标',
  goals: '目标',
  governance: '治理',
  green: '绿色',
  growth: '成长',
  gain: '获得',
  habit: '习惯',
  health: '健康',
  healthy: '健康',
  heritage: '遗产',
  honesty: '诚实',
  hunting: '求职',
  industry: '行业',
  information: '信息',
  improve: '提升',
  intelligent: '智能',
  intelligence: '智能',
  interpersonal: '人际',
  internship: '实习',
  job: '工作',
  market: '市场',
  knowledge: '知识',
  learning: '学习',
  lifestyle: '生活方式',
  lifelong: '终身',
  long: '长期',
  match: '匹配',
  management: '管理',
  manage: '管理',
  mental: '心理',
  mindset: '心态',
  negative: '消极',
  network: '网络',
  opportunity: '机会',
  path: '路径',
  peer: '同伴',
  performance: '表现',
  personal: '个人',
  physical: '身体',
  planning: '规划',
  plan: '规划',
  policies: '政策',
  pollution: '污染',
  positive: '积极',
  practical: '实践',
  pressure: '压力',
  privacy: '隐私',
  productivity: '效率',
  professional: '职业',
  protect: '保护',
  protection: '保护',
  psychological: '心理',
  public: '公共',
  quality: '质量',
  requirements: '要求',
  regulation: '监管',
  resilience: '韧性',
  resources: '资源',
  responsibility: '责任',
  risk: '风险',
  rules: '规则',
  security: '安全',
  sector: '行业',
  safety: '安全',
  sense: '责任感',
  set: '设定',
  service: '服务',
  skills: '技能',
  skill: '技能',
  smart: '智能',
  social: '社会',
  sorting: '分类',
  start: '创业',
  strategy: '策略',
  strategies: '策略',
  strengthen: '增强',
  stress: '压力',
  structure: '结构',
  support: '支持',
  sustainable: '可持续',
  technological: '技术',
  technology: '技术',
  thinking: '思维',
  time: '时间',
  traditional: '传统',
  take: '承担',
  work: '工作',
  tourist: '旅游',
  attraction: '景点',
  exchange: '交流',
  trends: '趋势',
  values: '价值观',
  volunteer: '志愿服务',
  waste: '垃圾'
};

const GENERATED_PHRASE_MEANINGS: Array<[RegExp, string]> = [
  [/financial sector/i, '金融行业；银行、证券、保险等金融服务领域'],
  [/banking business/i, '银行业务；银行提供的金融服务'],
  [/capital market/i, '资本市场；股票、债券等长期资金市场'],
  [/risk management/i, '风险管理；识别、评估并控制风险'],
  [/financial regulation/i, '金融监管；规范金融机构和市场运行'],
  [/start a business/i, '创业；创办公司或项目'],
  [/career planning/i, '职业规划；为长期职业发展设定路径'],
  [/job opportunit/i, '就业机会；可申请或发展的岗位机会'],
  [/professional skills/i, '职业技能；岗位所需的专业能力'],
  [/work experience/i, '工作经验；实践经历和岗位积累'],
  [/time management/i, '时间管理；合理安排任务和进度'],
  [/manage stress/i, '压力管理；调节工作或学习压力'],
  [/mental health/i, '心理健康；情绪状态和心理适应能力'],
  [/physical health/i, '身体健康；体能和生理状态'],
  [/public health/i, '公共卫生；群体健康和疾病预防'],
  [/sleep quality/i, '睡眠质量；休息效果和睡眠状态'],
  [/healthy diet/i, '健康饮食；均衡营养和良好饮食习惯'],
  [/develop professional competence/i, '提升职业能力；培养岗位所需素质'],
  [/improve communication skills/i, '提升沟通技能；增强表达与协作能力'],
  [/strengthen adaptability/i, '增强适应能力；应对新环境和变化'],
  [/keep learning continuously/i, '持续学习；不断更新知识和能力'],
  [/enhance execution ability/i, '提升执行力；把计划落实为行动'],
  [/face employment pressure/i, '面对就业压力；应对求职竞争和不确定性'],
  [/match job requirements/i, '匹配岗位要求；满足职位能力条件'],
  [/gain a competitive edge/i, '获得竞争优势；形成更强的求职或发展优势'],
  [/adopt job-hunting strategies/i, '采用求职策略；有计划地寻找岗位机会'],
  [/accumulate practical experience/i, '积累实践经验；通过真实任务提升能力'],
  [/set long-term goals/i, '设定长期目标；明确持续发展的方向'],
  [/clarify career values/i, '明确职业价值观；判断职业选择的优先级'],
  [/follow industry trends/i, '关注行业趋势；了解行业变化方向'],
  [/plan a growth path/i, '规划成长路径；安排能力提升步骤'],
  [/fulfill professional responsibility/i, '履行职业责任；承担岗位义务和伦理要求'],
  [/academic achievement/i, '学业成就；学习成果和学术表现'],
  [/online learning/i, '在线学习；通过网络课程或数字平台学习'],
  [/critical thinking/i, '批判性思维；分析和判断问题的能力'],
  [/build confidence/i, '建立自信；增强面对挑战的信心'],
  [/make a plan/i, '制定计划；安排目标、步骤和时间'],
  [/civilized behavior/i, '文明行为；符合公共规则和礼仪的举止'],
  [/save energy/i, '节约能源；减少能源消耗'],
  [/regular exercise/i, '规律运动；保持稳定的锻炼习惯'],
  [/online privacy/i, '网络隐私；个人信息和线上数据保护'],
  [/technological innovation/i, '技术创新；用新技术改进产品或服务'],
  [/social media/i, '社交媒体；线上信息发布和互动平台'],
  [/honesty and integrity/i, '诚信；诚实守信和行为正直'],
  [/local culture/i, '地方文化；地域传统、习俗和生活方式'],
  [/travel experience/i, '旅行经历；旅游过程中的见闻和体验'],
  [/population aging/i, '人口老龄化；老年人口比例上升'],
  [/greater awareness/i, '更强意识；对问题的主动关注和认知'],
  [/traffic congestion/i, '交通拥堵；道路通行效率下降'],
  [/access information/i, '获取信息；查找、理解并使用所需信息'],
  [/ensure safety/i, '确保安全；降低风险并保护生命健康'],
  [/sustainable development/i, '可持续发展；兼顾当下需求和长期环境责任'],
  [/sustainable energy/i, '可持续能源；低碳、清洁并可长期利用的能源'],
  [/public safety/i, '公共安全；维护群体生命财产和社会秩序'],
  [/restore damaged ecosystems/i, '修复受损生态系统；恢复生态功能和环境质量'],
  [/withstand setbacks/i, '承受挫折；在困难后保持韧性并继续行动'],
  [/learning efficiency/i, '学习效率；在有限时间内获得更好学习效果'],
  [/learning strategy/i, '学习策略；改进学习过程和结果的方法'],
  [/lifelong learning/i, '终身学习；持续更新知识和能力'],
  [/academic performance/i, '学业表现；课程、考试和学习成果的整体表现'],
  [/personal growth/i, '个人成长；能力、心智和责任感的持续提升'],
  [/communication skills/i, '沟通技能；清晰表达、倾听和协作的能力'],
  [/develop a habit/i, '养成习惯；通过持续行动形成稳定行为方式'],
  [/digital technology/i, '数字技术；数据、网络和智能工具的应用'],
  [/network security/i, '网络安全；保护系统、数据和个人信息免受风险'],
  [/follow the rules/i, '遵守规则；按公共规范和制度行动'],
  [/sense of responsibility/i, '责任感；愿意承担义务并对结果负责'],
  [/demonstrate health and safety/i, '体现健康与安全；关注身心状态和风险防护'],
  [/protect cultural heritage/i, '保护文化遗产；维护传统、文物和历史记忆'],
  [/traditional culture/i, '传统文化；长期传承的价值、习俗和艺术形式'],
  [/tourist attraction/i, '旅游景点；具有游览和文化体验价值的地点'],
  [/cultural heritage/i, '文化遗产；具有历史、艺术或社会价值的文化资源'],
  [/social responsibility/i, '社会责任；个人或组织对公共利益承担的义务'],
  [/public service/i, '公共服务；面向公众提供的基础支持和便利'],
  [/social fairness/i, '社会公平；机会、资源和规则的合理分配'],
  [/service industry/i, '服务行业；以提供服务满足需求的产业领域'],
  [/work efficiency/i, '工作效率；单位时间内完成任务的质量和速度'],
  [/take responsibility for/i, '对某事负责；承担具体事务的责任和后果'],
  [/take responsibility/i, '承担责任；主动履行义务并面对后果'],
  [/privacy protection/i, '隐私保护；防止个人信息被滥用或泄露'],
  [/environmental protection/i, '环境保护；减少污染并维护生态'],
  [/environmental awareness/i, '环保意识；主动关注生态影响'],
  [/green development/i, '绿色发展；兼顾增长与环境可持续'],
  [/team cooperation/i, '团队合作；成员协同完成共同目标'],
  [/maintain healthy habits/i, '保持健康习惯；长期坚持有益身心的生活方式'],
  [/tour the city/i, '城市游览；参观城市景点和公共空间'],
  [/causal relationship/i, '因果关系；事件之间的原因和结果联系'],
  [/clear relationship/i, '明确关系；厘清人与人或事物之间的联系'],
  [/\bAI technology\b|artificial intelligence/i, '人工智能技术；机器学习、算法等智能应用'],
  [/smart technology/i, '智能技术；自动化和数字化应用'],
  [/campus life/i, '校园生活；学校社团、课程和住宿等场景'],
  [/college life/i, '大学生活；大学阶段的学习、人际和成长经历'],
  [/cultural exchange/i, '文化交流；不同文化之间的沟通与理解']
];

const WORD_GLOSS_MEANINGS: Array<[RegExp, string]> = [
  [/financial sector|banking business/i, '金融业；银行业和金融服务领域'],
  [/banking circles|world of finance/i, '金融界；金融行业从业群体和圈层'],
  [/career|profession|professional/i, '职业；职业发展方向或专业身份'],
  [/employment|job hunting/i, '就业；求职过程和岗位获得'],
  [/\bwork\b|\bjob\b|office work/i, '工作；岗位职责或职业活动'],
  [/official business|office/i, '办公；处理办公室事务和工作流程'],
  [/pressure|stress/i, '压力；心理负担或外部要求'],
  [/ability|competence|skill/i, '能力；完成任务所需的素质和技能'],
  [/experience/i, '经验；实践经历和体会'],
  [/cooperation|collaboration/i, '合作；共同完成目标的行动'],
  [/responsibility|accountability/i, '责任；需要承担的义务和后果'],
  [/goal/i, '目标；行动方向和预期结果'],
  [/management/i, '管理；组织、协调和推进事务'],
  [/competition|competitive/i, '竞争；比较中的压力或优势'],
  [/efficiency|productivity/i, '效率；单位时间内完成任务的效果'],
  [/communication/i, '沟通；信息表达、理解与反馈'],
  [/education|training/i, '教育；学习培养和能力训练'],
  [/environment|ecological/i, '环境；自然生态或外部条件'],
  [/technology|digital|intelligent|algorithm/i, '技术；数字化和智能化应用'],
  [/health|healthy/i, '健康；身体或心理的良好状态']
];

const CHINESE_WORD_MEANINGS: Record<string, string> = {
  学习: '学习；获取知识并提升能力的过程',
  课程: '课程；围绕特定知识设计的学习内容',
  课堂: '课堂；开展教学、讨论和训练的场所',
  讲座: '讲座；围绕专题进行的公开讲解',
  社团: '社团；学生或群体基于兴趣组成的组织',
  教师: '教师；负责教学指导和学习支持的人',
  学生: '学生；接受教育并参与学习活动的人',
  校园: '校园；学校学习、生活和交流的空间',
  学分: '学分；衡量课程学习量和完成要求的单位',
  家庭: '家庭；承担养育、支持和价值传递的生活共同体',
  宿舍: '宿舍；学生或员工集中居住的场所',
  图书馆: '图书馆；获取书籍、资料和学习空间的机构',
  考试: '考试；检验学习成果和能力水平的方式',
  考试卷: '考试卷；用于测试知识掌握情况的题目材料',
  图书: '图书；承载知识、信息和阅读内容的出版物',
  口语: '口语；日常交流和课堂表达中的语言表达能力',
  论文: '论文；围绕问题展开论证的学术文本',
  阅读: '阅读；理解文本并获取信息的活动',
  写作: '写作；组织语言表达观点和内容',
  倾听: '倾听；认真接收他人信息并作出理解回应',
  合作者: '合作者；共同参与任务并承担协作责任的人',
  讨论: '讨论；围绕问题交换意见并形成判断',
  方法: '方法；解决问题或完成任务的路径',
  计划: '计划；提前安排目标、步骤和时间',
  习惯: '习惯；长期重复形成的行为方式',
  反馈: '反馈；对行为、结果或信息作出的回应',
  思维: '思维；分析、判断和解决问题的认知活动',
  执行: '执行；把计划落实为具体行动',
  表达: '表达；用语言或行为传递观点',
  思考: '思考；对问题进行分析和判断',
  独立: '独立；自主判断、行动并承担相应责任',
  演讲: '演讲；面向听众清晰表达观点和信息',
  判断: '判断；基于证据作出结论或选择',
  选择: '选择；在多个方案中作出取舍',
  行动: '行动；为实现目标采取的具体做法',
  坚持: '坚持；在困难或压力下持续行动',
  勇气: '勇气；面对挑战、风险或不确定性时采取行动的品质',
  梦想: '梦想；个人希望实现的长期目标',
  成长: '成长；能力、经验和心智持续提升',
  提升: '提升；让能力、质量或水平进一步提高',
  自我: '自我；个人身份、意识和成长主体',
  成功: '成功；目标达成或取得积极结果',
  失败: '失败；目标未达成后的经验来源',
  拖延: '拖延；推迟任务导致效率下降的行为',
  金融: '金融；资金流通、投资和风险管理活动',
  创业: '创业；创办项目或企业并承担经营风险',
  薪资: '薪资；劳动获得的工资和报酬',
  简历: '简历；展示经历、能力和求职信息的材料',
  人才: '人才；具备专业能力和发展潜力的人',
  工作: '工作；承担岗位职责并完成任务的活动',
  办公: '办公；处理工作事务和协作流程',
  管理: '管理；组织资源、协调人员并推进目标',
  城市: '城市；人口、服务和治理活动集中的地区',
  大城市: '大城市；人口规模和公共服务高度集中的城市',
  城市化: '城市化；人口和产业向城市集聚的过程',
  乡村: '乡村；以农业、社区和地方生活为主的区域',
  社区: '社区；居民共同生活和参与治理的基层空间',
  社会: '社会；由群体关系、制度和公共生活组成的整体',
  公平: '公平；机会、资源和规则的合理分配',
  政策: '政策；公共机构制定的行动规则和安排',
  服务: '服务；为公众或个人提供支持和便利',
  治理: '治理；通过规则、协作和执行解决公共问题',
  问题: '问题；需要分析和解决的矛盾或困难',
  影响: '影响；对行为、结果或环境产生的作用',
  意识: '意识；对问题、规则或责任的认识',
  尊重: '尊重；承认他人价值和差异的态度',
  支持: '支持；提供资源、帮助或情感鼓励',
  改善: '改善；让现状变得更合理或更有效',
  老龄化: '老龄化；老年人口比例上升的社会现象',
  养老: '养老；为老年生活提供照护和保障',
  生育: '生育；人口出生和家庭养育相关议题',
  交通: '交通；人员和物品流动的道路与运输系统',
  差距: '差距；群体之间资源、机会或水平的不平衡',
  暴力: '暴力；以伤害或威胁方式破坏安全的行为',
  幸福: '幸福；生活满意、身心稳定和价值实现的状态',
  文化: '文化；价值观、传统、知识和生活方式的总和',
  传播: '传播；信息、文化或观点向外扩散的过程',
  传统: '传统；长期延续的习俗、观念和文化形式',
  文物: '文物；具有历史、艺术或文化价值的遗存',
  博物馆: '博物馆；收藏、展示和教育文化资源的机构',
  景点: '景点；具有游览、文化或自然价值的地点',
  留学: '留学；到海外接受教育和跨文化学习',
  形象: '形象；公众对个人、组织或文化的整体印象',
  历史: '历史；过去事件、经验和社会记忆',
  风俗: '风俗；地方或群体长期形成的生活习惯',
  理解: '理解；准确把握信息、观点或他人处境',
  保护: '保护；防止资源、权利或环境受到损害',
  低碳: '低碳；减少碳排放的生活和发展方式',
  能源: '能源；支撑生产生活的动力资源',
  分类: '分类；按标准区分和整理对象',
  回收: '回收；重新收集并利用废弃资源',
  垃圾: '垃圾；需要分类处理的废弃物',
  资源: '资源；可被利用以满足需求的条件或材料',
  循环: '循环；资源反复利用和持续流动',
  绿色: '绿色；环保、低碳和可持续的方向',
  自然: '自然；生态环境和非人为系统',
  气候: '气候；长期天气状态和环境条件',
  地球: '地球；人类共同生活的自然家园',
  饮食: '饮食；食物选择、营养和生活习惯',
  网络: '网络；线上连接、信息传递和数字活动空间',
  平台: '平台；连接用户、内容或服务的数字载体',
  数据: '数据；可记录、分析和利用的信息',
  支付: '支付；完成交易和资金转移的行为',
  购物: '购物；购买商品或服务的消费行为',
  商务: '商务；交易、运营和商业协作相关活动',
  电子书: '电子书；以数字形式阅读和传播的书籍内容',
  电子: '电子；数字技术、在线服务和电子设备相关概念',
  媒体: '媒体；传播信息和影响公众认知的渠道',
  视频: '视频；以影像和声音呈现的信息内容',
  直播: '直播；实时在线传播内容或互动销售',
  信息: '信息；可传递、理解和使用的内容',
  安全: '安全；免受风险、伤害或威胁的状态',
  创新: '创新；用新方法、新技术或新思路改进现状',
  升级: '升级；功能、质量或水平的提升',
  工具: '工具；帮助完成任务的方法或设备',
  素养: '素养；知识、能力和态度的综合表现',
  诚信: '诚信；诚实守信并遵守承诺的品质',
  情绪: '情绪；个体对事件产生的心理感受和反应',
  睡眠: '睡眠；恢复体力和维持心理状态的休息过程',
  锻炼: '锻炼；通过运动提升体能和健康水平',
  心理: '心理；人的情感、认知和内在状态',
  焦虑: '焦虑；面对压力或不确定性产生的紧张情绪',
  节奏: '节奏；生活、学习或工作的速度与安排',
  手机: '手机；连接信息、社交和服务的移动终端',
  医院: '医院；提供诊疗、护理和健康服务的机构',
  就医: '就医；寻求医疗诊断和治疗的行为',
  治疗: '治疗；通过医学或干预方式改善健康问题',
  恢复: '恢复；健康、秩序或能力回到较好状态',
  平衡: '平衡；在不同需求和压力之间保持稳定',
  数字: '数字；信息化和技术化语境中的数据形式',
  法治: '法治；以法律规则约束行为和维护秩序',
  朋友: '朋友；具有信任、支持和情感连接的人际关系',
  好朋友: '好朋友；相互信任并提供支持的亲密朋友',
  老朋友: '老朋友；长期保持联系和信任的朋友',
  关系: '关系；人与人、群体或事物之间的联系',
  礼仪: '礼仪；体现尊重、秩序和文明交往的行为规范',
  公民: '公民；享有权利并承担公共责任的社会成员',
  态度: '态度；面对问题时表现出的立场和倾向',
  卫生: '卫生；维护健康、防控疾病的清洁和公共措施',
  公共: '公共；面向社会成员共同利益的领域',
  质量: '质量；事物满足需求和标准的程度',
  运动: '运动；增强体质和调节状态的身体活动',
  单车: '单车；短途出行和绿色交通中的自行车工具',
  旅游: '旅游；离开日常环境进行游览和体验',
  节日: '节日；承载传统、纪念和公共庆祝的时间节点',
  认同: '认同；对价值、身份或文化产生接受和归属',
  探索: '探索；主动寻找新知识、路径或可能性',
  人口: '人口；特定地区或群体中的人员总量和结构',
  贫富: '贫富；财富占有和生活条件的差异状态',
  原则: '原则；判断和行动时遵循的基本准则',
  志愿: '志愿；主动参与服务或承担公共事务的意愿',
  时间: '时间；安排任务、节奏和效率的基础资源',
  污染: '污染；有害物质或行为对环境造成的破坏',
  生活: '生活；日常行为、需求和社会实践的总和',
  生活方式: '生活方式；个人或群体长期形成的日常习惯',
  连接: '连接；建立信息、关系或系统之间的联系',
  状态: '状态；身心、事务或环境在某一时刻的表现',
  持续: '持续；某种状态或行动保持并延续下去',
  经济: '经济；资源生产、分配、交换和消费活动',
  食品: '食品；供人食用并关系健康安全的产品',
  副食品: '副食品；除主食外补充日常饮食的食品',
  中和: '中和；抵消影响并达到相对平衡的过程',
  变暖: '变暖；气温持续上升并影响生态和生活',
  全球: '全球；跨越国家和地区的整体范围',
  道德: '道德；判断行为善恶和责任边界的价值规范',
  振兴: '振兴；通过资源投入和治理改善发展状态',
  住房: '住房；满足居住需求并影响生活质量的基础条件',
  行为: '行为；个人或群体表现出的具体行动方式'
};

const NOISY_GENERATED_WORDS = new Set([
  '保护神',
  '管理人',
  '质量数',
  '运动家',
  '卫生棉',
  '洋垃圾',
  '垃圾股',
  '中和剂',
  '电子盘',
  '电子狗',
  '阳电子',
  '价电子',
  '性关系',
  '关系式',
  '关系到',
  '道德经',
  '出问题',
  '主义',
  '体育界'
]);

function isNoisyGeneratedWord(word: string): boolean {
  return NOISY_GENERATED_WORDS.has(word) || /神$|家$|股$|车$|桶$/.test(word) && /保护|运动|垃圾/.test(word);
}

const CURATED_PHRASE_GROUPS: Array<{
  keywords: string[];
  phrases: OfflineLexiconPhrase[];
}> = [
  {
    keywords: ['金融', '财政', '银行', '资本', '投资'],
    phrases: [
      {
        phrase: 'financial sector',
        chinese: '金融行业',
        relatedTo: ['finance', 'financial', 'banking'],
        example: '用于描述银行、证券、保险等金融行业整体。',
        source: 'curated-mobile'
      },
      {
        phrase: 'banking business',
        chinese: '银行业务',
        relatedTo: ['banking', 'business', 'finance'],
        example: '用于描述银行及相关金融服务业务。',
        source: 'curated-mobile'
      },
      {
        phrase: 'capital market',
        chinese: '资本市场',
        relatedTo: ['capital', 'market', 'finance'],
        example: '用于描述股票、债券等长期资金市场。',
        source: 'curated-mobile'
      },
      {
        phrase: 'risk management',
        chinese: '风险管理',
        relatedTo: ['risk', 'management', 'finance'],
        example: '用于描述金融活动中的风险识别、评估和控制。',
        source: 'curated-mobile'
      },
      {
        phrase: 'financial regulation',
        chinese: '金融监管',
        relatedTo: ['financial', 'regulation', 'policy'],
        example: '用于描述金融机构、市场和业务的监管要求。',
        source: 'curated-mobile'
      }
    ]
  },
  {
    keywords: ['可持续', '低碳', '碳', '绿色', '环保', '消费', '节能', '减排', '垃圾', '环境', '生态', '能源', '新能源'],
    phrases: [
      {
        phrase: 'sustainable consumption',
        chinese: '可持续消费',
        relatedTo: ['sustainable', 'consumption', 'green'],
        example: '用于描述减少浪费、兼顾环境责任的消费方式。',
        source: 'curated-mobile'
      },
      {
        phrase: 'carbon neutrality',
        chinese: '碳中和；实现净零碳排放',
        relatedTo: ['carbon', 'neutrality', 'climate'],
        example: '用于描述通过减排和抵消实现净零碳排放的目标。',
        source: 'curated-mobile'
      },
      {
        phrase: 'green finance',
        chinese: '绿色金融',
        relatedTo: ['green', 'finance', 'sustainable'],
        example: '用于描述支持环保、低碳和可持续项目的金融活动。',
        source: 'curated-mobile'
      },
      {
        phrase: 'low-carbon lifestyle',
        chinese: '低碳生活方式',
        relatedTo: ['low', 'carbon', 'lifestyle'],
        example: '用于描述减少能源消耗和碳排放的日常生活选择。',
        source: 'curated-mobile'
      },
      {
        phrase: 'environmental responsibility',
        chinese: '环境责任',
        relatedTo: ['environmental', 'responsibility'],
        example: '用于描述个人、企业或社会对生态保护应承担的责任。',
        source: 'curated-mobile'
      }
    ]
  }
];

const CATEGORY_PHRASE_TOKENS: Record<string, string[]> = {
  校园教育: ['academic', 'education', 'study', 'learn', 'learning', 'school', 'student', 'course'],
  个人成长: ['growth', 'habit', 'skill', 'confidence', 'goal', 'personal'],
  科技网络: ['technology', 'digital', 'online', 'network', 'data', 'internet'],
  环境生态: ['environment', 'energy', 'climate', 'green', 'sustainable'],
  健康生活: ['health', 'healthy', 'medical', 'safety', 'exercise', 'wellbeing'],
  就业职场: ['work', 'job', 'career', 'business', 'management', 'professional'],
  文化旅游: ['culture', 'travel', 'tour', 'local', 'city', 'heritage'],
  社会议题: ['society', 'social', 'problem', 'issue', 'policy', 'public']
};

function normalizeChinese(text: string): string {
  return String(text || '').replace(/\s+/g, '').trim();
}

function ensureChineseWord(text: string): string {
  const query = normalizeChinese(text);

  if (!query) {
    throw new Error('请输入中文词语');
  }

  if (!/^[\u3400-\u9fff]+$/.test(query)) {
    throw new Error('当前版本只支持中文输入');
  }

  return query;
}

function createId(prefix: string, index: number): string {
  return `${prefix}-${index + 1}`;
}

function countSharedChars(left: string, right: string): number {
  return countSharedCharacters(left, right);
}

function buildCandidateTokens(query: string, anchor: string): string[] {
  return buildGeneratorCandidateTokens(query, anchor);
}

function lookupWords(token: string): OfflineLexiconWord[] {
  return lookupOfflineWords(token);
}

function lookupExactWord(word: string): OfflineLexiconWord | null {
  return lookupWords(word).find((entry) => entry.word === word) || null;
}

function tokenizeEnglish(text: string): string[] {
  return tokenizeEnglishText(text);
}

function tokenizeGeneratedEnglish(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .map((token) => token.trim())
    .filter(Boolean);
}

function matchGeneratedMeaning(value: string, patterns: Array<[RegExp, string]>): string {
  const raw = String(value || '').trim();
  const matched = patterns.find(([pattern]) => pattern.test(raw));
  return matched?.[1] || '';
}

function translateGeneratedEnglish(value: string, options: { allowPhraseMatch?: boolean } = {}): string {
  if (options.allowPhraseMatch !== false) {
    const matchedPhrase = matchGeneratedMeaning(value, GENERATED_PHRASE_MEANINGS);
    if (matchedPhrase) {
      return matchedPhrase;
    }
  }

  const terms = tokenizeGeneratedEnglish(value)
    .map((token) => GENERATED_MEANING_TERMS[token])
    .filter(Boolean);

  return Array.from(new Set(terms)).slice(0, 4).join('；');
}

function resolveGeneratedWordMeaning(word: string, gloss: string, notePrefix: string): string {
  const directChinese = CHINESE_WORD_MEANINGS[word];
  if (directChinese) {
    return directChinese;
  }

  const matchedGloss = matchGeneratedMeaning(gloss, WORD_GLOSS_MEANINGS);
  if (matchedGloss) {
    return `${word}相关概念：${matchedGloss}`;
  }

  const translated = translateGeneratedEnglish(gloss, { allowPhraseMatch: false });
  if (translated) {
    const terms = translated.split('；').filter((term) => term && term !== word);
    if (terms.length >= 2) {
      return `${word}相关概念：${terms.slice(0, 4).join('；')}`;
    }

    if (terms.length === 1) {
      return `${word}：${terms[0]}相关表达，可用于${notePrefix}层面的讨论`;
    }
  }

  return `${word}：可用于补充${notePrefix}层面的讨论角度`;
}

function resolveGeneratedPhraseMeaning(phrase: OfflineLexiconPhrase): string {
  const directChinese = String(phrase.chinese || '').trim();
  const genericChinese = directChinese.includes('短语') || directChinese.includes('表达');

  if (directChinese && !genericChinese) {
    return directChinese;
  }

  const translated = translateGeneratedEnglish(phrase.phrase);
  return translated || '主题相关表达';
}

function resolveThemeHint(query: string): ThemeHint | null {
  return getOfflineThemeHint(query);
}

function pickAnchor(query: string, themeHint: ThemeHint | null): { anchor: string; anchorEntry: OfflineLexiconWord | null } {
  return selectGeneratorAnchor({ query, themeHint, lookupWords }) as {
    anchor: string;
    anchorEntry: OfflineLexiconWord | null;
  };
}

function buildCandidatePool(query: string, anchor: string): OfflineLexiconWord[] {
  const tokens = buildCandidateTokens(query, anchor);
  const candidates: OfflineLexiconWord[] = [];

  tokens.forEach((token) => {
    lookupWords(token).forEach((entry) => {
      candidates.push(entry);
    });
  });

  return rankGeneratorCandidates(candidates, { query, anchor });
}

function createPhraseItem(word: string, notePrefix: string, itemIndex: number, pinyin = '', gloss = ''): PhraseItem {
  const meaning = resolveGeneratedWordMeaning(word, gloss, notePrefix);

  return {
    id: createId('item', itemIndex),
    text: word,
    pinyin,
    meaning,
    note: `可用于${notePrefix}场景，表达“${meaning}”。`
  };
}

function createCollocationItem(phrase: OfflineLexiconPhrase, itemIndex: number): PhraseItem {
  const meaning = resolveGeneratedPhraseMeaning(phrase);
  const example = String(phrase.example || '').trim();
  const note = /[\u3400-\u9fff]/.test(example) ? example : `短语含义：${meaning}。`;

  return {
    id: createId('phrase', itemIndex),
    text: phrase.phrase,
    pinyin: '',
    meaning,
    note
  };
}

function createSubThemeItem(
  text: string,
  note: string,
  itemIndex: number,
  itemType: 'word' | 'phrase',
  meaning = note
): PhraseItem {
  return {
    id: createId(itemType === 'word' ? 'word' : 'phrase', itemIndex),
    text,
    pinyin: '',
    meaning,
    note,
    level: 'cet6',
    relation: 'subtheme'
  };
}

function createPhraseGroup(
  title: string,
  words: OfflineLexiconWord[],
  notePrefix: string,
  groupIndex: number,
  supplementWords: string[],
  fallbackWords: string[],
  backupWords: OfflineLexiconWord[],
  globalUsedWords: Set<string>
): PhraseGroup {
  const items: PhraseItem[] = [];
  const usedWords = new Set<string>();

  function addEntry(entry: OfflineLexiconWord, itemIndex: number): void {
    if (items.length >= 5 || usedWords.has(entry.word) || globalUsedWords.has(entry.word) || isNoisyGeneratedWord(entry.word)) {
      return;
    }

    usedWords.add(entry.word);
    globalUsedWords.add(entry.word);
    items.push(createPhraseItem(entry.word, notePrefix, groupIndex * 10 + itemIndex, entry.pinyin, entry.gloss));
  }

  words.forEach((entry, itemIndex) => {
    addEntry(entry, itemIndex);
  });

  supplementWords.forEach((word) => {
    const exactEntry = lookupExactWord(word);
    if (!exactEntry) {
      return;
    }

    addEntry(exactEntry, items.length);
  });

  fallbackWords.forEach((word) => {
    const exactEntry = lookupExactWord(word);
    if (!exactEntry) {
      return;
    }

    addEntry(exactEntry, items.length);
  });

  backupWords.forEach((entry) => {
    if (items.length >= 5) {
      return;
    }

    addEntry(entry, items.length);
  });

  return {
    id: createId('group', groupIndex),
    title,
    items
  };
}

function buildFallbackWords(query: string, affixes: string[], position: 'prefix' | 'suffix'): string[] {
  return affixes.map((affix) => (position === 'prefix' ? `${affix}${query}` : `${query}${affix}`));
}

function buildPhraseTokens(anchorEntry: OfflineLexiconWord | null, candidates: OfflineLexiconWord[], themeHint: ThemeHint | null): string[] {
  const tokens = new Set<string>();

  if (themeHint) {
    (CATEGORY_PHRASE_TOKENS[themeHint.category] || []).forEach((token) => tokens.add(token));
  }

  [anchorEntry, ...candidates.slice(0, 10)].forEach((entry) => {
    if (!entry) {
      return;
    }

    tokenizeEnglish(entry.gloss).forEach((token) => {
      if (!ENGLISH_STOPWORDS.has(token)) {
        tokens.add(token);
      }
    });
    ((entry as { tokens?: string[] }).tokens || []).forEach((token) => {
      if (!ENGLISH_STOPWORDS.has(token)) {
        tokens.add(token);
      }
    });
  });

  return Array.from(tokens);
}

function getCuratedPhrases(query: string, anchor: string): OfflineLexiconPhrase[] {
  const target = `${query}${anchor}`;
  const matched = CURATED_PHRASE_GROUPS.find((group) => group.keywords.some((keyword) => target.includes(keyword)));
  return matched?.phrases || [];
}

function isLowQualityPhraseCandidate(phrase: OfflineLexiconPhrase): boolean {
  return /^(attend|go to|skip|express|exhibit)\s+/i.test(phrase.phrase) || /\bsexual\b/i.test(phrase.phrase);
}

function buildPhraseGroup(query: string, anchor: string, anchorEntry: OfflineLexiconWord | null, candidates: OfflineLexiconWord[], themeHint: ThemeHint | null): PhraseGroup {
  const tokens = buildPhraseTokens(anchorEntry, candidates, themeHint);
  const scored = rankDictionaryPhrases(offlinePhrases, {
    tokens,
    category: themeHint?.category
  }) as RankedDictionaryPhrase[];

  const curatedPhrases = getCuratedPhrases(query, anchor);
  const phraseSource = curatedPhrases.length >= 5
    ? curatedPhrases
    : [...curatedPhrases, ...scored.map((item) => item.phrase)];
  const items = phraseSource
    .filter((phrase) => !isLowQualityPhraseCandidate(phrase))
    .filter((phrase, index, phrases) => phrases.findIndex((candidate) => candidate.phrase === phrase.phrase) === index)
    .map((phrase) => ({ phrase, meaning: resolveGeneratedPhraseMeaning(phrase) }))
    .filter((entry, index, entries) => entries.findIndex((candidate) => candidate.meaning === entry.meaning) === index)
    .slice(0, 6)
    .map((entry, index) => createCollocationItem(entry.phrase, 40 + index));

  if (items.length < 4) {
    scored.slice(0, 12).forEach((item) => {
      const phrase = item.phrase;
      if (items.length >= 6 || isLowQualityPhraseCandidate(phrase) || items.some((item) => item.text === phrase.phrase)) {
        return;
      }
      const meaning = resolveGeneratedPhraseMeaning(phrase);
      if (items.some((item) => item.meaning === meaning)) {
        return;
      }

      items.push(createCollocationItem(phrase, 40 + items.length));
    });
  }

  return {
    id: 'group-5',
    title: '短语搭配',
    items
  };
}

function resolveSubThemePlan(query: string, themeHint: ThemeHint | null): SubThemeLexiconPlan | null {
  return getOfflineSubThemePlan(query, themeHint?.anchor);
}

function buildSubThemeGroups(plan: SubThemeLexiconPlan): PhraseGroup[] {
  return plan.subThemes.slice(0, 3).map((subTheme, groupIndex) => {
    const words = subTheme.words.slice(0, 5).map((item, itemIndex) =>
      createSubThemeItem(
        item.text,
        `在“${plan.theme}”话题中用于讨论“${subTheme.title}”方向的关键概念：${item.text}。`,
        groupIndex * 20 + itemIndex,
        'word',
        `${subTheme.title}中的关键概念：${item.text}`
      )
    );
    const phrases = subTheme.phrases.slice(0, 5).map((item, itemIndex) =>
      createSubThemeItem(
        item.text,
        `在“${plan.theme}”话题中表示“${translateGeneratedEnglish(item.text) || '主题相关表达'}”，常用于“${subTheme.title}”方向。`,
        groupIndex * 20 + 10 + itemIndex,
        'phrase',
        `${subTheme.title}中的常用短语：${translateGeneratedEnglish(item.text) || '主题相关表达'}`
      )
    );

    return {
      id: createId('subtheme-group', groupIndex),
      title: subTheme.title,
      items: [...words, ...phrases],
      subThemes: [
        {
          id: createId('subtheme', groupIndex),
          title: subTheme.title,
          reason: subTheme.reason,
          words,
          phrases,
          qualityScore: words.length + phrases.length
        }
      ]
    };
  });
}

function buildGroups(query: string, anchor: string, anchorEntry: OfflineLexiconWord | null, themeHint: ThemeHint | null): PhraseGroup[] {
  const subThemePlan = resolveSubThemePlan(query, themeHint);
  if (subThemePlan) {
    return buildSubThemeGroups(subThemePlan);
  }

  const candidates = buildCandidatePool(query, anchor);
  const categoryGroups = themeHint
    ? getOfflineCategorySupplementGroups(themeHint.category)
    : [];
  const globalUsedWords = new Set<string>([query]);

  const directPool = candidates.filter((entry) => entry.word.includes(anchor));
  const suffixPool = candidates.filter((entry) => entry.word.startsWith(anchor));
  const prefixPool = candidates.filter((entry) => entry.word.endsWith(anchor));
  const charPool = candidates.filter((entry) => countSharedChars(query, entry.word) >= 2);
  const commonPool = candidates.filter((entry) => entry.tags.includes('common'));

  const wordGroups = DEFAULT_GROUP_BLUEPRINTS.map((blueprint, groupIndex) => {
    const supplementWords = categoryGroups[groupIndex] || [];
    const fallbackWords = buildFallbackWords(anchor, blueprint.affixes, blueprint.position);
    const backupWords = candidates.slice(groupIndex * 6, groupIndex * 6 + 12);

    const pool =
      groupIndex === 0
        ? directPool
        : groupIndex === 1
          ? suffixPool
          : groupIndex === 2
            ? prefixPool
            : groupIndex === 3
              ? charPool
              : commonPool;

    return createPhraseGroup(
      blueprint.title,
      pool,
      blueprint.notePrefix,
      groupIndex,
      supplementWords,
      fallbackWords,
      backupWords,
      globalUsedWords
    );
  });

  return [
    ...wordGroups.filter((group) => group.items.length > 0),
    buildPhraseGroup(query, anchor, anchorEntry, candidates, themeHint)
  ];
}

function buildReadableHint(query: string, anchor: string, themeHint: ThemeHint | null, subThemePlan: SubThemeLexiconPlan | null): string {
  const parts = [
    `离线词典已接入 ${offlineDictionaryStats.wordCount} 条词语`,
    `${offlineDictionaryStats.phraseCount} 条短语`
  ];

  if (subThemePlan) {
    parts.push(`已启用六级子主题输出：${subThemePlan.subThemes.length} 个子主题，每个子主题 5 个词语和 5 个短语`);
  } else if (themeHint) {
    parts.push(`当前命中四六级高频主题分类：${themeHint.category}`);
  } else if (anchor !== query) {
    parts.push(`当前按锚点“${anchor}”扩展相关词`);
  } else {
    parts.push('当前按离线常用词库进行扩展补全');
  }

  return parts.join('；');
}

export function buildLocalPhraseRecord(rawQuery: string): PhraseRecord {
  const query = ensureChineseWord(rawQuery);
  const now = new Date().toISOString();
  const themeHint = resolveThemeHint(query);
  const { anchor, anchorEntry } = pickAnchor(query, themeHint);
  const subThemePlan = resolveSubThemePlan(query, themeHint);
  const groups = buildGroups(query, anchor, anchorEntry, themeHint);

  return {
    id: `local-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    center: {
      chinese: query,
      pinyin: anchorEntry?.pinyin || '',
      hint: buildReadableHint(query, anchor, themeHint, subThemePlan)
    },
    groups,
    isCollected: false,
    createdAt: now,
    updatedAt: now,
    meta: {
      sourceMode: 'mobile-offline-lexicon',
      matchedTheme: themeHint ? query : anchor,
      dictUsed: true
    }
  };
}

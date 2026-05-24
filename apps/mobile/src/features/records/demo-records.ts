import type { PhraseRecord } from './types';

const now = '2026-04-14T12:00:00.000Z';

export const demoRecords: PhraseRecord[] = [
  {
    id: 'demo-health',
    center: {
      chinese: '健康',
      pinyin: 'jian4 kang1',
      hint: '身体与生活状态'
    },
    groups: [
      {
        id: 'group-1',
        title: '核心搭配',
        items: [
          { id: 'item-1-1', text: '健康管理', pinyin: 'jian4 kang1 guan3 li3', note: '关注长期维护和习惯建立' },
          { id: 'item-1-2', text: '健康饮食', pinyin: 'jian4 kang1 yin3 shi2', note: '强调饮食结构与节奏' }
        ]
      },
      {
        id: 'group-2',
        title: '相关短语',
        items: [
          { id: 'item-2-1', text: '心理健康', pinyin: 'xin1 li3 jian4 kang1', note: '覆盖情绪与压力管理' },
          { id: 'item-2-2', text: '身体健康', pinyin: 'shen1 ti3 jian4 kang1', note: '偏向体检、锻炼和恢复' }
        ]
      }
    ],
    isCollected: true,
    createdAt: now,
    updatedAt: now,
    meta: {
      sourceMode: 'demo-seed',
      matchedTheme: '健康',
      dictUsed: false,
      exactMatch: true
    }
  },
  {
    id: 'demo-education',
    center: {
      chinese: '教育',
      pinyin: 'jiao4 yu4',
      hint: '学习体系与培养过程'
    },
    groups: [
      {
        id: 'group-1',
        title: '核心搭配',
        items: [
          { id: 'item-1-1', text: '教育资源', pinyin: 'jiao4 yu4 zi1 yuan2', note: '偏向课程、教材和教师供给' },
          { id: 'item-1-2', text: '教育改革', pinyin: 'jiao4 yu4 gai3 ge2', note: '用于政策和制度变化场景' }
        ]
      },
      {
        id: 'group-2',
        title: '相关短语',
        items: [
          { id: 'item-2-1', text: '基础教育', pinyin: 'ji1 chu3 jiao4 yu4', note: '强调学校阶段和普及性' },
          { id: 'item-2-2', text: '终身教育', pinyin: 'zhong1 shen1 jiao4 yu4', note: '强调持续学习和能力更新' }
        ]
      }
    ],
    isCollected: false,
    createdAt: '2026-04-13T10:30:00.000Z',
    updatedAt: '2026-04-13T10:30:00.000Z',
    meta: {
      sourceMode: 'demo-seed',
      matchedTheme: '教育',
      dictUsed: false
    }
  },
  {
    id: 'demo-learning',
    center: {
      chinese: '学习',
      pinyin: 'xue2 xi2',
      hint: '获取知识与训练能力'
    },
    groups: [
      {
        id: 'group-1',
        title: '核心搭配',
        items: [
          { id: 'item-1-1', text: '学习方法', pinyin: 'xue2 xi2 fang1 fa3', note: '用于总结策略和节奏安排' },
          { id: 'item-1-2', text: '学习目标', pinyin: 'xue2 xi2 mu4 biao1', note: '用于计划阶段和成果衡量' }
        ]
      },
      {
        id: 'group-2',
        title: '相关短语',
        items: [
          { id: 'item-2-1', text: '主动学习', pinyin: 'zhu3 dong4 xue2 xi2', note: '强调主动输入与复盘' },
          { id: 'item-2-2', text: '学习效率', pinyin: 'xue2 xi2 xiao4 lu:4', note: '强调时间利用和专注度' }
        ]
      }
    ],
    isCollected: false,
    createdAt: '2026-04-12T09:00:00.000Z',
    updatedAt: '2026-04-12T09:00:00.000Z',
    meta: {
      sourceMode: 'demo-seed',
      matchedTheme: '学习',
      dictUsed: false
    }
  }
];

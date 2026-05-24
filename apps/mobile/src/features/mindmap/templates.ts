import type { MindmapTemplate } from './types';

export const MINDMAP_TEMPLATES: MindmapTemplate[] = [
  {
    id: 'classic-tree',
    label: '经典树状',
    description: '暖色卡片，适合复习与打印',
    background: '#F6EFE4',
    rootFill: '#F1DDC0',
    groupBorder: '#D9B98F',
    chipFill: '#FFF8EC',
    accent: '#8B5E34'
  },
  {
    id: 'colorful-branch',
    label: '彩色分支',
    description: '更适合课堂展示和快速浏览',
    background: '#EEF4FF',
    rootFill: '#E4EEFF',
    groupBorder: '#90B2FF',
    chipFill: '#FFFFFF',
    accent: '#3D7BF7'
  },
  {
    id: 'minimal-mono',
    label: '极简黑白',
    description: '适合结构梳理和正式场景',
    background: '#F7F7F7',
    rootFill: '#FFFFFF',
    groupBorder: '#20242B',
    chipFill: '#FFFFFF',
    accent: '#20242B'
  },
  {
    id: 'academic-pro',
    label: '专业学术',
    description: '偏学术汇报风格',
    background: '#EEF3F8',
    rootFill: '#D8E5F1',
    groupBorder: '#6D89A6',
    chipFill: '#FFFFFF',
    accent: '#345B85'
  }
];

export function getMindmapTemplate(templateId: MindmapTemplate['id']): MindmapTemplate {
  return MINDMAP_TEMPLATES.find((template) => template.id === templateId) ?? MINDMAP_TEMPLATES[0];
}

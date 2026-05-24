import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { exportMindmapAsHtml, exportMindmapAsPdf } from '@/export/mindmap-export-service';
import { getMindmapTemplate, MINDMAP_TEMPLATES } from '@/features/mindmap/templates';
import type { MindmapTemplateId } from '@/features/mindmap/types';
import { useMindmapStore } from '@/store/use-mindmap-store';
import { SacredButton, SacredInput, SacredPanel, SacredStatus } from '@/ui/sacred-components';
import { sacredTheme } from '@/ui/theme';

type MindmapScreenViewProps = {
  recordId?: string;
};

export function MindmapScreenView({ recordId }: MindmapScreenViewProps) {
  const {
    draft,
    isLoading,
    isSaving,
    hasUnsavedChanges,
    error,
    loadDraft,
    saveDraft,
    selectTemplate,
    updateRoot,
    updateGroupTitle,
    updateWord,
    addGroup,
    removeGroup,
    addWord,
    removeWord
  } = useMindmapStore();
  const [exportMessage, setExportMessage] = React.useState<string | null>(null);
  const [isExporting, setIsExporting] = React.useState(false);

  React.useEffect(() => {
    if (recordId) {
      void loadDraft(recordId);
    }
  }, [recordId, loadDraft]);

  const activeTemplate = getMindmapTemplate(draft?.templateId ?? 'classic-tree');

  async function handleExport(format: 'html' | 'pdf'): Promise<void> {
    if (!draft || isExporting) {
      return;
    }

    setIsExporting(true);
    setExportMessage(null);

    try {
      const result = format === 'pdf' ? await exportMindmapAsPdf(draft) : await exportMindmapAsHtml(draft);
      setExportMessage(result.shared ? `已分享 ${format.toUpperCase()}` : `已导出 ${format.toUpperCase()}`);
    } catch (nextError) {
      setExportMessage(nextError instanceof Error ? nextError.message : '导出失败');
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: activeTemplate.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerCard}>
          <Text style={styles.kicker}>脑图整理</Text>
          <Text style={styles.title}>主题脑图</Text>
          <Text style={styles.metaLine}>记录 ID：{recordId}</Text>
          <Text style={styles.body}>
            这里把当前主题拆成中心节点和分支节点，适合整理讲述顺序、快速改标题和导出展示版。
          </Text>
        </View>

        {isLoading ? <SacredStatus label="同步" message="正在读取脑图..." /> : null}
        {error ? <SacredStatus tone="error" message={error} /> : null}
        {exportMessage ? <SacredStatus tone="success" label="导出" message={exportMessage} /> : null}

        {draft ? (
          <>
            <SacredPanel style={styles.templatePanel}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>样式模板</Text>
                <Text style={styles.sectionMeta}>选择一套视觉风格后继续编辑</Text>
              </View>
              <View style={styles.templateList}>
                {MINDMAP_TEMPLATES.map((template) => {
                  const isActive = template.id === draft.templateId;

                  return (
                    <SacredButton
                      key={template.id}
                      label={template.label}
                      variant={isActive ? 'primary' : 'secondary'}
                      active={isActive}
                      onPress={() => recordId && void selectTemplate(recordId, template.id as MindmapTemplateId)}
                    />
                  );
                })}
              </View>
              <Text style={styles.templateDescription}>
                {isSaving ? '正在保存脑图...' : `${activeTemplate.label}：${activeTemplate.description}`}
              </Text>
            </SacredPanel>

            <View style={[styles.rootCard, { backgroundColor: 'rgba(255,255,255,0.75)', borderColor: activeTemplate.accent }]}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>中心节点</Text>
                <Text style={styles.sectionMeta}>先整理主题名称，再补充提示语</Text>
              </View>
              <SacredInput
                label="中心标题"
                value={draft.rootTitle}
                onChangeText={(value) => updateRoot({ rootTitle: value })}
                placeholder="输入中心标题"
              />
              <SacredInput
                label="副标题"
                value={draft.rootSubtitle}
                onChangeText={(value) => updateRoot({ rootSubtitle: value })}
                placeholder="输入副标题"
              />
              <SacredInput
                label="提示语"
                multiline
                value={draft.rootHint}
                onChangeText={(value) => updateRoot({ rootHint: value })}
                placeholder="输入主题提示语"
              />
              <View style={styles.actionRow}>
                <SacredButton label="新增分支" variant="secondary" onPress={() => addGroup()} />
                <SacredButton
                  label={isSaving ? '保存中' : '保存脑图'}
                  active={!hasUnsavedChanges || isSaving}
                  onPress={() => void saveDraft()}
                  disabled={!hasUnsavedChanges || isSaving}
                />
              </View>
              <View style={styles.actionRow}>
                <SacredButton label={isExporting ? '处理中' : '导出 PDF'} variant="secondary" onPress={() => void handleExport('pdf')} disabled={isExporting} />
                <SacredButton label={isExporting ? '处理中' : '导出 HTML'} variant="secondary" onPress={() => void handleExport('html')} disabled={isExporting} />
              </View>
            </View>

            {draft.groups.map((group, index) => (
              <View
                key={group.id}
                style={[styles.groupCard, { borderColor: activeTemplate.groupBorder, backgroundColor: 'rgba(255,255,255,0.7)' }]}
              >
                <View style={styles.groupHeader}>
                  <View style={styles.groupTitleBlock}>
                    <Text style={styles.groupIndex}>分支 {String(index + 1).padStart(2, '0')}</Text>
                    <Text style={[styles.groupTitle, { color: activeTemplate.accent }]}>{group.title}</Text>
                  </View>
                  <SacredButton label="删除分支" variant="ghost" onPress={() => removeGroup(group.id)} />
                </View>

                <SacredInput
                  label="分支标题"
                  value={group.title}
                  onChangeText={(value) => updateGroupTitle(group.id, value)}
                  placeholder="输入分支标题"
                />

                <View style={styles.wordGrid}>
                  {group.items.map((item, itemIndex) => (
                    <View key={item.id} style={[styles.wordChip, { backgroundColor: activeTemplate.background, borderColor: activeTemplate.groupBorder }]}>
                      <SacredInput
                        label={`节点 ${itemIndex + 1}`}
                        value={item.text}
                        onChangeText={(value) => updateWord(group.id, item.id, { text: value })}
                        placeholder="输入节点文字"
                      />
                      <SacredInput
                        label="拼音"
                        value={item.pinyin || ''}
                        onChangeText={(value) => updateWord(group.id, item.id, { pinyin: value })}
                        placeholder="输入拼音"
                      />
                      <SacredInput
                        label="说明"
                        multiline
                        value={item.note}
                        onChangeText={(value) => updateWord(group.id, item.id, { note: value })}
                        placeholder="输入节点说明"
                      />
                      <SacredButton label="删除节点" variant="ghost" onPress={() => removeWord(group.id, item.id)} />
                    </View>
                  ))}
                </View>

                <SacredButton label="新增节点" variant="secondary" onPress={() => addWord(group.id)} />
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1
  },
  content: {
    padding: 16,
    gap: 14
  },
  headerCard: {
    backgroundColor: 'rgba(255,255,255,0.84)',
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.md,
    padding: 16,
    gap: 10
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    color: sacredTheme.colors.textDim
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: sacredTheme.colors.text
  },
  metaLine: {
    color: sacredTheme.colors.primary,
    fontSize: 11
  },
  body: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 20
  },
  templatePanel: {
    borderRadius: sacredTheme.radius.md,
    padding: 16,
    gap: 10
  },
  sectionHeader: {
    gap: 4
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: sacredTheme.colors.text
  },
  sectionMeta: {
    color: sacredTheme.colors.textDim,
    fontSize: 11
  },
  templateList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  templateDescription: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 19
  },
  rootCard: {
    borderWidth: 2,
    borderRadius: sacredTheme.radius.lg,
    padding: 16,
    gap: 10
  },
  groupCard: {
    borderWidth: 1,
    borderRadius: sacredTheme.radius.md,
    padding: 16,
    gap: 12
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12
  },
  groupTitleBlock: {
    flex: 1,
    gap: 3
  },
  groupIndex: {
    color: sacredTheme.colors.textDim,
    fontSize: 10,
    fontWeight: '700'
  },
  groupTitle: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1
  },
  wordGrid: {
    gap: 10
  },
  wordChip: {
    borderWidth: 1,
    borderRadius: sacredTheme.radius.sm,
    padding: 12,
    gap: 8
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  }
});

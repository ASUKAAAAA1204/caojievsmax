import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { exportRecordAsHtml, exportRecordAsPdf } from '@/export/record-export-service';
import type { PhraseGroup, PhraseItem, PhraseRecord } from '@/features/records/types';
import { buildWordLocation, formatPhraseForDisplay, formatPinyinForDisplay, resolveWordDetail } from '@/features/records/word-detail';
import { useLearningStore } from '@/store/use-learning-store';
import { useRecordStore } from '@/store/use-record-store';
import { SacredButton, SacredInput, SacredPanel, SacredStatus } from '@/ui/sacred-components';
import { sacredTheme } from '@/ui/theme';

type RecordDetailScreenViewProps = {
  recordId?: string;
};

type GroupContent = {
  words: PhraseItem[];
  phrases: PhraseItem[];
};

type LearningItemState = 'new' | 'learning' | 'review' | 'mastered' | 'suspended' | 'unknown';

function cloneRecord(record: PhraseRecord): PhraseRecord {
  return JSON.parse(JSON.stringify(record)) as PhraseRecord;
}

function normalizeLearningKey(value: string): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\u4e00-\u9fa5-]/g, '');
}

function buildLearningItemId(type: 'word' | 'phrase' | 'subtheme', value: string): string {
  return `${type}-${normalizeLearningKey(value)}`;
}

function splitGroupContent(group: PhraseGroup): GroupContent {
  const subTheme = group.subThemes?.[0];

  if (subTheme) {
    return {
      words: subTheme.words.slice(0, 5),
      phrases: subTheme.phrases.slice(0, 5)
    };
  }

  const titleLooksLikePhraseGroup = group.title.includes('短语') || group.title.toLowerCase().includes('phrase');
  const words = group.items
    .filter((item) => !item.id.startsWith('phrase-') && !titleLooksLikePhraseGroup)
    .slice(0, 5);
  const phrases = group.items
    .filter((item) => item.id.startsWith('phrase-') || titleLooksLikePhraseGroup)
    .slice(0, 5);

  return {
    words,
    phrases
  };
}

function getGroupSummary(group: PhraseGroup): string {
  const { words, phrases } = splitGroupContent(group);
  return `${words.length} 词汇 / ${phrases.length} 短语`;
}

function summarizePhrase(item: PhraseItem): string {
  const source = item.meaning || item.note || '';
  return source.split(/\n/)[0]?.trim() || '主题相关表达';
}

function updateDraftGroupTitle(draft: PhraseRecord, groupId: string, title: string): PhraseRecord {
  return {
    ...draft,
    groups: draft.groups.map((group) => (group.id === groupId ? { ...group, title } : group))
  };
}

function updateDraftCenterHint(draft: PhraseRecord, hint: string): PhraseRecord {
  return {
    ...draft,
    center: {
      ...draft.center,
      hint
    }
  };
}

function shortMeaning(item: PhraseItem): string {
  const source = item.meaning || item.note || item.pinyin || '';
  return source.split(/[；;。.\n]/)[0]?.trim() || source;
}

function buildSubThemeMeaning(group: PhraseGroup, content: GroupContent): string {
  const wordText = content.words.map((item) => item.text).filter(Boolean).join('、');
  const phraseText = content.phrases.map((item) => item.text).filter(Boolean).join('、');
  return [`子主题：${group.title}`, wordText ? `词汇：${wordText}` : '', phraseText ? `短语：${phraseText}` : '']
    .filter(Boolean)
    .join('\n');
}

export function RecordDetailScreenView({ recordId }: RecordDetailScreenViewProps) {
  const router = useRouter();
  const { record, isLoading, isSaving, error, loadRecord, toggleCollect, saveRecord } = useRecordStore();
  const { progressItems, addWord, loadDashboard } = useLearningStore();
  const [draft, setDraft] = React.useState<PhraseRecord | null>(null);
  const [isEditing, setIsEditing] = React.useState(false);
  const [expandedGroups, setExpandedGroups] = React.useState<Record<string, boolean>>({});
  const [saveMessage, setSaveMessage] = React.useState<string | null>(null);
  const [exportMessage, setExportMessage] = React.useState<string | null>(null);
  const [learningMessage, setLearningMessage] = React.useState<string | null>(null);
  const [learningError, setLearningError] = React.useState<string | null>(null);
  const [savingLearningId, setSavingLearningId] = React.useState<string | null>(null);
  const [isExporting, setIsExporting] = React.useState(false);

  React.useEffect(() => {
    if (recordId) {
      void loadRecord(recordId);
    }
  }, [recordId, loadRecord]);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  React.useEffect(() => {
    if (!record) {
      setDraft(null);
      return;
    }

    setDraft(cloneRecord(record));
    setIsEditing(false);
    setSaveMessage(null);
    setExportMessage(null);
    setExpandedGroups(
      record.groups.reduce<Record<string, boolean>>((accumulator, group, index) => {
        accumulator[group.id] = false;
        return accumulator;
      }, {})
    );
  }, [record]);

  const isDirty = React.useMemo(() => {
    if (!record || !draft) {
      return false;
    }

    return JSON.stringify(record) !== JSON.stringify(draft);
  }, [draft, record]);

  const displayRecord = draft || record;
  const centerPinyin = displayRecord ? formatPinyinForDisplay(displayRecord.center.pinyin) : '';

  function getLearningState(itemId: string): LearningItemState {
    return (progressItems.find((item) => item.itemId === itemId || item.wordId === itemId)?.state || 'unknown') as LearningItemState;
  }

  function getLearningLabel(itemId: string): string {
    const state = getLearningState(itemId);

    if (state === 'mastered') {
      return '已掌握';
    }

    if (state === 'suspended') {
      return '已暂停';
    }

    if (state === 'new' || state === 'learning' || state === 'review') {
      return '已加入';
    }

    return '加入学习';
  }

  function toggleGroup(groupId: string): void {
    setExpandedGroups((current) => ({
      ...current,
      [groupId]: !current[groupId]
    }));
  }

  function openWordDetail(groupId: string, itemId: string): void {
    if (!recordId) {
      return;
    }

    router.push(`/record/${recordId}/word/${buildWordLocation(groupId, itemId)}` as never);
  }

  async function handleSave(): Promise<void> {
    if (!draft || !isDirty) {
      setIsEditing(false);
      return;
    }

    await saveRecord(draft);
    setSaveMessage('已保存到本地记录');
    setIsEditing(false);
  }

  function handleCancelEdit(): void {
    if (record) {
      setDraft(cloneRecord(record));
    }
    setIsEditing(false);
  }

  async function handleExport(format: 'html' | 'pdf'): Promise<void> {
    const targetRecord = draft || record;
    if (!targetRecord || isExporting) {
      return;
    }

    setIsExporting(true);
    setExportMessage(null);

    try {
      const result = format === 'pdf' ? await exportRecordAsPdf(targetRecord) : await exportRecordAsHtml(targetRecord);
      setExportMessage(result.shared ? `已分享 ${format.toUpperCase()}` : `已导出 ${format.toUpperCase()}`);
    } catch (nextError) {
      setExportMessage(nextError instanceof Error ? nextError.message : '导出失败');
    } finally {
      setIsExporting(false);
    }
  }

  async function handleAddPhrase(group: PhraseGroup, phrase: PhraseItem): Promise<void> {
    if (!recordId || !displayRecord || savingLearningId) {
      return;
    }

    const itemId = buildLearningItemId('phrase', phrase.text);
    setSavingLearningId(itemId);
    setLearningMessage(null);
    setLearningError(null);

    try {
      await addWord({
        itemId,
        itemType: 'phrase',
        wordId: itemId,
        wordText: phrase.text,
        title: phrase.text,
        phonetic: phrase.pinyin || '',
        meaning: phrase.meaning || phrase.note || '',
        sourceRecordId: recordId,
        sourceGroupId: group.id,
        sourceItemId: phrase.id,
        tags: ['phrase', displayRecord.meta.matchedTheme || displayRecord.center.chinese].filter(Boolean)
      });
      setLearningMessage(`已加入短语：${formatPhraseForDisplay(phrase.text)}`);
    } catch (nextError) {
      setLearningError(nextError instanceof Error ? nextError.message : '加入短语失败');
    } finally {
      setSavingLearningId(null);
    }
  }

  async function handleAddSubTheme(group: PhraseGroup): Promise<void> {
    if (!recordId || !displayRecord || savingLearningId) {
      return;
    }

    const content = splitGroupContent(group);
    const itemId = buildLearningItemId('subtheme', `${displayRecord.center.chinese}-${group.title}`);
    setSavingLearningId(itemId);
    setLearningMessage(null);
    setLearningError(null);

    try {
      await addWord({
        itemId,
        itemType: 'subtheme',
        wordId: itemId,
        wordText: group.title,
        title: group.title,
        meaning: buildSubThemeMeaning(group, content),
        sourceRecordId: recordId,
        sourceGroupId: group.id,
        sourceItemId: group.id,
        tags: ['subtheme', displayRecord.center.chinese].filter(Boolean)
      });
      setLearningMessage(`已加入子主题：${group.title}`);
    } catch (nextError) {
      setLearningError(nextError instanceof Error ? nextError.message : '加入子主题失败');
    } finally {
      setSavingLearningId(null);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        {isLoading ? <SacredStatus label="同步" message="正在读取本地记录..." /> : null}
        {error ? <SacredStatus tone="error" message={error} /> : null}
        {saveMessage ? <SacredStatus tone="success" label="保存" message={saveMessage} /> : null}
        {exportMessage ? <SacredStatus tone="success" label="导出" message={exportMessage} /> : null}
        {learningMessage ? <SacredStatus tone="success" label="学习" message={learningMessage} /> : null}
        {learningError ? <SacredStatus tone="error" label="学习" message={learningError} /> : null}

        {!isLoading && !displayRecord ? (
          <SacredPanel style={styles.compactPanel}>
            <Text style={styles.sectionTitle}>记录不存在</Text>
            <Text style={styles.body}>本地数据库中没有找到这条记录。</Text>
          </SacredPanel>
        ) : null}

        {displayRecord ? (
          <>
            <SacredPanel style={styles.heroPanel}>
              <View style={styles.heroHeader}>
                <View style={styles.heroCopy}>
                  <Text style={styles.eyebrow}>生成结果</Text>
                  <Text style={styles.recordTitle}>{displayRecord.center.chinese}</Text>
                  {centerPinyin ? <Text style={styles.recordPinyin}>{centerPinyin}</Text> : null}
                </View>
                <View style={styles.heroActions}>
                  <SacredButton
                    label={displayRecord.isCollected ? '已收藏' : '收藏'}
                    variant="secondary"
                    active={displayRecord.isCollected}
                    onPress={() => void toggleCollect()}
                  />
                  {isEditing ? (
                    <SacredButton label="取消" variant="ghost" onPress={handleCancelEdit} />
                  ) : (
                    <SacredButton label="编辑" onPress={() => setIsEditing(true)} />
                  )}
                </View>
              </View>

              <View style={styles.hintCard}>
                <Text style={styles.hintLabel}>主题说明</Text>
                <Text style={styles.heroMeaning}>{displayRecord.center.hint}</Text>
              </View>

              <View style={styles.metaRow}>
                <Text style={styles.metaBadge}>{displayRecord.groups.slice(0, 3).length} 个核心子主题</Text>
                <Text style={styles.metaBadge}>主题 {displayRecord.meta.matchedTheme || '未标注'}</Text>
                <Text style={styles.metaBadge}>{displayRecord.meta.dictUsed ? '离线词库' : '本地记录'}</Text>
              </View>

              <View style={styles.actionRow}>
                <SacredButton label="脑图" variant="secondary" onPress={() => recordId && router.push(`/mindmap/${recordId}` as never)} />
                <SacredButton label={isExporting ? '导出中' : 'PDF'} variant="ghost" onPress={() => void handleExport('pdf')} disabled={isExporting} />
                <SacredButton label={isExporting ? '导出中' : 'HTML'} variant="ghost" onPress={() => void handleExport('html')} disabled={isExporting} />
              </View>
            </SacredPanel>

            {isEditing ? (
              <SacredPanel style={styles.editPanel}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>编辑模式</Text>
                  <Text style={styles.sectionMeta}>调整主题说明和子主题标题</Text>
                </View>
                <SacredInput
                  label="主题说明"
                  multiline
                  value={draft?.center.hint || ''}
                  onChangeText={(value) =>
                    setDraft((currentDraft) => (currentDraft ? updateDraftCenterHint(currentDraft, value) : currentDraft))
                  }
                />
                {draft?.groups.slice(0, 3).map((group) => (
                  <SacredInput
                    key={group.id}
                    label={`子主题 ${group.id}`}
                    value={group.title}
                    onChangeText={(value) =>
                      setDraft((currentDraft) => (currentDraft ? updateDraftGroupTitle(currentDraft, group.id, value) : currentDraft))
                    }
                  />
                ))}
                <View style={styles.actionRow}>
                  <SacredButton label={isSaving ? '保存中' : '保存'} onPress={() => void handleSave()} disabled={isSaving || !isDirty} />
                  <SacredButton label="取消编辑" variant="secondary" onPress={handleCancelEdit} />
                </View>
              </SacredPanel>
            ) : null}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>结果结构</Text>
              <Text style={styles.sectionMeta}>词汇可点开查看，短语可直接加入学习</Text>
            </View>

            {displayRecord.groups.slice(0, 3).map((group, index) => (
              <SubThemePanel
                key={group.id}
                group={group}
                index={index}
                expanded={Boolean(expandedGroups[group.id])}
                onToggle={() => toggleGroup(group.id)}
                onOpenWord={(itemId) => openWordDetail(group.id, itemId)}
                onAddPhrase={(item) => void handleAddPhrase(group, item)}
                onAddSubTheme={() => void handleAddSubTheme(group)}
                subThemeItemId={buildLearningItemId('subtheme', `${displayRecord.center.chinese}-${group.title}`)}
                getLearningLabel={getLearningLabel}
                savingLearningId={savingLearningId}
              />
            ))}

            {displayRecord.groups.length > 3 ? (
              <SacredPanel style={styles.compactPanel}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>补充分组</Text>
                  <Text style={styles.sectionMeta}>{displayRecord.groups.length - 3} 个补充主题已收起</Text>
                </View>
                {displayRecord.groups.slice(3).map((group) => (
                  <Text key={group.id} style={styles.supplementLine}>
                    {group.title} · {getGroupSummary(group)}
                  </Text>
                ))}
              </SacredPanel>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function SubThemePanel({
  group,
  index,
  expanded,
  onToggle,
  onOpenWord,
  onAddPhrase,
  onAddSubTheme,
  subThemeItemId,
  getLearningLabel,
  savingLearningId
}: {
  group: PhraseGroup;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  onOpenWord: (itemId: string) => void;
  onAddPhrase: (item: PhraseItem) => void;
  onAddSubTheme: () => void;
  subThemeItemId: string;
  getLearningLabel: (itemId: string) => string;
  savingLearningId: string | null;
}) {
  const content = splitGroupContent(group);
  const subThemeLabel = getLearningLabel(subThemeItemId);

  return (
    <SacredPanel style={styles.subThemePanel}>
      <Pressable onPress={onToggle} style={styles.subThemeHeader} accessibilityRole="button" hitSlop={8}>
        <View style={styles.subThemeTitleBlock}>
          <Text style={styles.eyebrow}>子主题 {String(index + 1).padStart(2, '0')}</Text>
          <Text style={styles.subThemeTitle}>{group.title}</Text>
        </View>
        <View style={styles.subThemeMetaBlock}>
          <Text style={styles.subThemeMeta}>{content.words.length} 词 / {content.phrases.length} 短语</Text>
          <Text style={styles.expandMark}>{expanded ? '收起' : '展开'}</Text>
        </View>
      </Pressable>

      {expanded ? (
        <View style={styles.subThemeBody}>
          <View style={styles.learningMiniRow}>
            <SacredButton
              label={subThemeLabel === '加入学习' ? '加入子主题' : subThemeLabel}
              variant="ghost"
              active={subThemeLabel === '已加入' || subThemeLabel === '已掌握'}
              disabled={Boolean(savingLearningId)}
              onPress={onAddSubTheme}
              style={styles.compactButton}
            />
          </View>
          <View style={styles.inlineHeader}>
            <Text style={styles.inlineTitle}>词汇</Text>
            <Text style={styles.inlineMeta}>每张卡保留词形、音标和释义摘要</Text>
          </View>
          {content.words.length > 0 ? (
            <View style={styles.wordGrid}>
              {content.words.map((item) => (
                <WordTile key={item.id} item={item} onPress={() => onOpenWord(item.id)} />
              ))}
            </View>
          ) : (
            <Text style={styles.emptyText}>当前子主题暂无词汇。</Text>
          )}

          <View style={styles.inlineHeader}>
            <Text style={styles.inlineTitle}>短语</Text>
            <Text style={styles.inlineMeta}>展示短语和解释，减少拥挤换行</Text>
          </View>
          {content.phrases.length > 0 ? (
            <View style={styles.phraseList}>
              {content.phrases.map((item) => (
                <View key={item.id} style={styles.phraseCard}>
                  <View style={styles.phraseCopy}>
                    <Text style={styles.phraseText}>{formatPhraseForDisplay(item.text)}</Text>
                    <Text style={styles.phraseMeaning} numberOfLines={2}>{summarizePhrase(item)}</Text>
                  </View>
                  <SacredButton
                    label={getLearningLabel(buildLearningItemId('phrase', item.text))}
                    variant="ghost"
                    style={styles.phraseLearnButton}
                    disabled={Boolean(savingLearningId)}
                    onPress={() => onAddPhrase(item)}
                  />
                </View>
              ))}
            </View>
          ) : (
            <Text style={styles.emptyText}>当前子主题暂无短语。</Text>
          )}
        </View>
      ) : null}
    </SacredPanel>
  );
}

function WordTile({ item, onPress }: { item: PhraseItem; onPress: () => void }) {
  const detail = React.useMemo(() => {
    return resolveWordDetail(
      {
        id: 'preview',
        center: { chinese: '', pinyin: '', hint: '' },
        groups: [],
        isCollected: false,
        createdAt: '',
        updatedAt: '',
        meta: { sourceMode: '', matchedTheme: '', dictUsed: false }
      },
      {
        groupId: '',
        itemId: item.id,
        groupTitle: '',
        item,
        siblings: []
      }
    );
  }, [item]);

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.wordTile, pressed && styles.wordTilePressed]} accessibilityRole="button" hitSlop={8}>
      <View style={styles.wordTileHeader}>
        <Text style={styles.wordText} numberOfLines={1}>{item.text}</Text>
        <Text style={styles.wordLevel}>{detail.levelLabel}</Text>
      </View>
      {detail.phonetic ? <Text style={styles.wordPinyin} numberOfLines={1}>{detail.phonetic}</Text> : null}
      <Text style={styles.wordMeaning} numberOfLines={2}>{detail.meaning || shortMeaning(item)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: sacredTheme.colors.background
  },
  content: {
    padding: 16,
    gap: 14
  },
  compactPanel: {
    padding: 14,
    gap: 8
  },
  heroPanel: {
    padding: 16,
    gap: 12
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12
  },
  heroCopy: {
    flex: 1,
    gap: 3
  },
  heroActions: {
    alignItems: 'flex-end',
    gap: 6
  },
  eyebrow: {
    color: sacredTheme.colors.textDim,
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: '700'
  },
  recordTitle: {
    color: sacredTheme.colors.text,
    fontSize: 24,
    fontWeight: '700'
  },
  recordPinyin: {
    color: sacredTheme.colors.primary,
    fontSize: 12,
    lineHeight: 16
  },
  hintCard: {
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.sm,
    backgroundColor: sacredTheme.colors.panelStrong,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6
  },
  hintLabel: {
    color: sacredTheme.colors.textDim,
    fontSize: 10,
    fontWeight: '700'
  },
  heroMeaning: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 20
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  metaBadge: {
    color: sacredTheme.colors.primary,
    fontSize: 11,
    borderWidth: 1,
    borderColor: sacredTheme.colors.lineStrong,
    borderRadius: sacredTheme.radius.sm,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: 'rgba(255,255,255,0.58)'
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  compactButton: {
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  editPanel: {
    padding: 14,
    gap: 10
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  sectionTitle: {
    color: sacredTheme.colors.text,
    fontSize: 15,
    fontWeight: '700'
  },
  sectionMeta: {
    color: sacredTheme.colors.textDim,
    fontSize: 11
  },
  body: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 19
  },
  subThemePanel: {
    padding: 12,
    gap: 10
  },
  subThemeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12
  },
  subThemeTitleBlock: {
    flex: 1,
    gap: 3
  },
  subThemeTitle: {
    color: sacredTheme.colors.text,
    fontSize: 16,
    fontWeight: '700'
  },
  subThemeMetaBlock: {
    alignItems: 'flex-end',
    gap: 4
  },
  subThemeMeta: {
    color: sacredTheme.colors.textDim,
    fontSize: 11
  },
  expandMark: {
    color: sacredTheme.colors.primary,
    fontSize: 11,
    fontWeight: '700'
  },
  subThemeBody: {
    borderTopWidth: 1,
    borderTopColor: sacredTheme.colors.line,
    paddingTop: 10,
    gap: 10
  },
  learningMiniRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  inlineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8
  },
  inlineTitle: {
    color: sacredTheme.colors.text,
    fontSize: 13,
    fontWeight: '700'
  },
  inlineMeta: {
    color: sacredTheme.colors.textDim,
    fontSize: 10
  },
  wordGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  wordTile: {
    width: '48%',
    minHeight: 94,
    borderWidth: 1,
    borderColor: sacredTheme.colors.lineStrong,
    borderRadius: sacredTheme.radius.sm,
    padding: 10,
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.78)'
  },
  wordTilePressed: {
    transform: [{ translateY: 1 }],
    opacity: 0.9
  },
  wordTileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6
  },
  wordText: {
    flex: 1,
    color: sacredTheme.colors.text,
    fontSize: 14,
    fontWeight: '700'
  },
  wordLevel: {
    color: sacredTheme.colors.primary,
    fontSize: 10,
    fontWeight: '700'
  },
  wordPinyin: {
    color: sacredTheme.colors.primary,
    fontSize: 11
  },
  wordMeaning: {
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 17
  },
  phraseList: {
    gap: 8
  },
  phraseCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.74)'
  },
  phraseCopy: {
    flex: 1,
    gap: 4
  },
  phraseText: {
    color: sacredTheme.colors.text,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18
  },
  phraseMeaning: {
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 18
  },
  phraseLearnButton: {
    minWidth: 72,
    paddingHorizontal: 9,
    paddingVertical: 6
  },
  emptyText: {
    color: sacredTheme.colors.textDim,
    fontSize: 12,
    lineHeight: 18
  },
  supplementLine: {
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 18
  }
});

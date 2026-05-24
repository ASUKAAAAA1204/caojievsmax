import { useRouter } from 'expo-router';
import React from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { findRecordWord, parseWordLocation, resolveWordDetail } from '@/features/records/word-detail';
import { useLearningStore } from '@/store/use-learning-store';
import { useRecordStore } from '@/store/use-record-store';
import { SacredButton, SacredPanel, SacredStatus } from '@/ui/sacred-components';
import { sacredTheme } from '@/ui/theme';

type WordDetailScreenViewProps = {
  recordId?: string;
  wordId?: string | string[];
};

function normalizeLearningKey(value: string): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\u4e00-\u9fa5-]/g, '');
}

export function WordDetailScreenView({ recordId, wordId }: WordDetailScreenViewProps) {
  const router = useRouter();
  const { record, isLoading, error, loadRecord } = useRecordStore();
  const { progressItems, addWord, markMastered, resume, suspend, loadDashboard } = useLearningStore();
  const [learningMessage, setLearningMessage] = React.useState<string | null>(null);
  const [learningError, setLearningError] = React.useState<string | null>(null);
  const [isLearningActionSaving, setIsLearningActionSaving] = React.useState(false);

  React.useEffect(() => {
    if (recordId) {
      void loadRecord(recordId);
    }
  }, [recordId, loadRecord]);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const location = parseWordLocation(wordId);
  const handle = record && location ? findRecordWord(record, location) : null;
  const detail = record && handle ? resolveWordDetail(record, handle) : null;
  const learningItemId = detail ? `word-${normalizeLearningKey(detail.title)}` : '';
  const currentProgress = progressItems.find((item) => item.itemId === learningItemId || item.wordId === learningItemId);
  const isSuspended = currentProgress?.state === 'suspended';
  const isMastered = currentProgress?.state === 'mastered';
  const isInLearning = Boolean(currentProgress);

  async function saveLearningItem(): Promise<void> {
    if (!record || !handle || !detail || !recordId || !learningItemId) {
      return;
    }

    await addWord({
      itemId: learningItemId,
      itemType: 'word',
      wordId: learningItemId,
      wordText: detail.title,
      title: detail.title,
      phonetic: detail.phonetic,
      meaning: detail.meaning,
      sourceRecordId: recordId,
      sourceGroupId: handle.groupId,
      sourceItemId: handle.itemId,
      tags: [detail.levelLabel, detail.sourceLabel].filter(Boolean)
    });
  }

  async function runLearningAction(action: 'add' | 'master' | 'suspend' | 'resume'): Promise<void> {
    if (!detail || !learningItemId || isLearningActionSaving) {
      return;
    }

    setIsLearningActionSaving(true);
    setLearningMessage(null);
    setLearningError(null);

    try {
      if (action === 'add') {
        await saveLearningItem();
        setLearningMessage('已加入学习队列');
      }

      if (action === 'master') {
        await saveLearningItem();
        await markMastered(learningItemId);
        setLearningMessage('已标记掌握');
      }

      if (action === 'suspend') {
        await saveLearningItem();
        await suspend(learningItemId);
        setLearningMessage('已暂停复习');
      }

      if (action === 'resume') {
        await saveLearningItem();
        await resume(learningItemId);
        setLearningMessage('已恢复复习');
      }
    } catch (nextError) {
      setLearningError(nextError instanceof Error ? nextError.message : '学习状态更新失败');
    } finally {
      setIsLearningActionSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        {isLoading ? <SacredStatus label="同步" message="正在读取词汇详情..." /> : null}
        {error ? <SacredStatus tone="error" message={error} /> : null}
        {learningMessage ? <SacredStatus tone="success" label="学习" message={learningMessage} /> : null}
        {learningError ? <SacredStatus tone="error" label="学习" message={learningError} /> : null}

        {!isLoading && (!record || !location || !handle || !detail) ? (
          <SacredPanel style={styles.panel}>
            <Text style={styles.title}>词汇不存在</Text>
            <Text style={styles.body}>当前记录中没有找到这个词汇入口。</Text>
            <SacredButton label="返回" variant="secondary" onPress={() => router.back()} />
          </SacredPanel>
        ) : null}

        {detail ? (
          <>
            <SacredPanel style={styles.heroPanel}>
              <View style={styles.heroHeader}>
                <View style={styles.heroCopy}>
                  <Text style={styles.eyebrow}>词汇详情</Text>
                  <Text style={styles.wordTitle}>{detail.title}</Text>
                  {detail.phonetic ? <Text style={styles.phonetic}>/{detail.phonetic}/</Text> : null}
                </View>
                <SacredButton label="返回" variant="secondary" onPress={() => router.back()} />
              </View>

              <View style={styles.metaRow}>
                <Text style={styles.metaBadge}>四/六级：{detail.levelLabel}</Text>
                <Text style={styles.metaBadge}>来源：{detail.sourceLabel}</Text>
                <Text style={styles.metaBadge}>组别：{handle?.groupTitle}</Text>
              </View>
              <View style={styles.learningActions}>
                <Text style={styles.learningStateText}>
                  学习：{isMastered ? '已掌握' : isSuspended ? '已暂停' : isInLearning ? '复习中' : '未加入'}
                </Text>
                <View style={styles.learningButtonRow}>
                  <SacredButton
                    label={isInLearning ? '已加入' : '加入学习'}
                    active={isInLearning && !isSuspended}
                    disabled={isLearningActionSaving}
                    onPress={() => void runLearningAction('add')}
                  />
                  <SacredButton
                    label="标记掌握"
                    variant="secondary"
                    active={isMastered}
                    disabled={isLearningActionSaving}
                    onPress={() => void runLearningAction('master')}
                  />
                  <SacredButton
                    label={isSuspended ? '恢复复习' : '暂停复习'}
                    variant="ghost"
                    disabled={isLearningActionSaving}
                    onPress={() => void runLearningAction(isSuspended ? 'resume' : 'suspend')}
                  />
                </View>
              </View>
            </SacredPanel>

            <DetailBlock key={`${detail.title}-meaning`} title={detail.meaningLabel} values={[detail.meaning]} defaultExpanded />
            <DetailBlock key={`${detail.title}-synonyms`} title="近义词" values={detail.synonyms} emptyText="暂无近义词" />
            <DetailBlock key={`${detail.title}-antonyms`} title="反义词" values={detail.antonyms} emptyText="暂无反义词" />
            <DetailBlock key={`${detail.title}-expressions`} title="常用表达" values={detail.expressions} emptyText="暂无常用表达" />
            <DetailBlock key={`${detail.title}-notes`} title="补充说明" values={detail.notes} emptyText="暂无补充说明" />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function DetailBlock({
  title,
  values,
  emptyText = '暂无内容',
  defaultExpanded = false
}: {
  title: string;
  values: string[];
  emptyText?: string;
  defaultExpanded?: boolean;
}) {
  const visibleValues = values.map((value) => value.trim()).filter(Boolean);
  const [expanded, setExpanded] = React.useState(defaultExpanded);

  return (
    <SacredPanel style={styles.panel}>
      <Pressable
        onPress={() => setExpanded((current) => !current)}
        style={styles.sectionHeader}
        accessibilityRole="button"
        hitSlop={8}
      >
        <View style={styles.sectionHeaderCopy}>
          <Text style={styles.sectionTitle}>{title}</Text>
          <Text style={styles.sectionHint}>{expanded ? '点击收起' : '点击展开'}</Text>
        </View>
        <Text style={styles.sectionMeta}>{visibleValues.length} 项</Text>
      </Pressable>
      {visibleValues.length > 0 ? (
        <View style={styles.detailList}>
          {visibleValues.slice(0, expanded ? 8 : 2).map((value) => (
            <View key={value} style={styles.detailRow}>
              <Text style={styles.detailText}>{value}</Text>
            </View>
          ))}
          {!expanded && visibleValues.length > 2 ? <Text style={styles.emptyText}>还有 {visibleValues.length - 2} 项收起</Text> : null}
        </View>
      ) : (
        <Text style={styles.emptyText}>{emptyText}</Text>
      )}
    </SacredPanel>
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
  panel: {
    padding: 14,
    gap: 10
  },
  heroPanel: {
    padding: 16,
    gap: 12
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12
  },
  heroCopy: {
    flex: 1,
    gap: 4
  },
  eyebrow: {
    color: sacredTheme.colors.textDim,
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: '700'
  },
  wordTitle: {
    color: sacredTheme.colors.text,
    fontSize: 24,
    fontWeight: '700'
  },
  phonetic: {
    color: sacredTheme.colors.primary,
    fontSize: 13,
    lineHeight: 18
  },
  title: {
    color: sacredTheme.colors.text,
    fontSize: 17,
    fontWeight: '700'
  },
  body: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 19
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
  learningActions: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: sacredTheme.colors.line,
    paddingTop: 10,
    gap: 8
  },
  learningStateText: {
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 17
  },
  learningButtonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  sectionHeaderCopy: {
    flex: 1,
    gap: 2
  },
  sectionTitle: {
    color: sacredTheme.colors.text,
    fontSize: 14,
    fontWeight: '700'
  },
  sectionHint: {
    color: sacredTheme.colors.textDim,
    fontSize: 10
  },
  sectionMeta: {
    color: sacredTheme.colors.textDim,
    fontSize: 11
  },
  detailList: {
    gap: 8
  },
  detailRow: {
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.sm,
    paddingHorizontal: 11,
    paddingVertical: 10,
    backgroundColor: 'rgba(255,255,255,0.7)'
  },
  detailText: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 20
  },
  emptyText: {
    color: sacredTheme.colors.textDim,
    fontSize: 12
  }
});

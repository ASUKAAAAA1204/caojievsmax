import { useFocusEffect, useRouter } from 'expo-router';
import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { buildWordLocation } from '@/features/records/word-detail';
import { useLearningStore } from '@/store/use-learning-store';
import { SacredButton, SacredPanel, SacredStatus } from '@/ui/sacred-components';
import { sacredTheme } from '@/ui/theme';

function formatDueTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '时间未知' : date.toLocaleString();
}

export function LearningScreenView() {
  const router = useRouter();
  const { words, dueItems, summary, isLoading, error, loadDashboard, review, markMastered, suspend } = useLearningStore();
  const [message, setMessage] = React.useState<string | null>(null);
  const [isReviewing, setIsReviewing] = React.useState(false);

  useFocusEffect(
    React.useCallback(() => {
      void loadDashboard();
    }, [loadDashboard])
  );

  const activeDueItem = dueItems[0] || null;
  const activeWord = activeDueItem ? words.find((word) => word.itemId === activeDueItem.itemId || word.wordId === activeDueItem.wordId) : null;

  async function handleReview(rating: 'again' | 'hard' | 'good' | 'easy'): Promise<void> {
    if (!activeDueItem || isReviewing) {
      return;
    }

    setIsReviewing(true);
    setMessage(null);

    try {
      await review(activeDueItem.itemId, rating);
      setMessage(`已按“${RATING_LABELS[rating]}”完成复习`);
    } finally {
      setIsReviewing(false);
    }
  }

  async function handleMastered(): Promise<void> {
    if (!activeDueItem || isReviewing) {
      return;
    }

    setIsReviewing(true);
    setMessage(null);

    try {
      await markMastered(activeDueItem.itemId);
      setMessage('已标记为掌握');
    } finally {
      setIsReviewing(false);
    }
  }

  async function handleSuspend(): Promise<void> {
    if (!activeDueItem || isReviewing) {
      return;
    }

    setIsReviewing(true);
    setMessage(null);

    try {
      await suspend(activeDueItem.itemId);
      setMessage('已暂停复习');
    } finally {
      setIsReviewing(false);
    }
  }

  function openSource(): void {
    if (!activeWord?.sourceRecordId || !activeWord.sourceGroupId || !activeWord.sourceItemId) {
      return;
    }

    router.push(`/record/${activeWord.sourceRecordId}/word/${buildWordLocation(activeWord.sourceGroupId, activeWord.sourceItemId)}` as never);
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <SacredPanel style={styles.heroPanel}>
          <Text style={styles.eyebrow}>离线复习台</Text>
          <Text style={styles.title}>学习队列</Text>
          <Text style={styles.body}>
            这里集中处理词汇、短语和子主题的离线复习。当前界面按记忆强度给出四档反馈，方便快速推进学习节奏。
          </Text>
          <View style={styles.actionRow}>
            <SacredButton label="历史记录" variant="secondary" onPress={() => router.push('/library')} />
            <SacredButton label="返回首页" variant="ghost" onPress={() => router.push('/')} />
          </View>
        </SacredPanel>

        {isLoading ? <SacredStatus label="同步" message="正在读取学习进度..." /> : null}
        {error ? <SacredStatus tone="error" message={error} /> : null}
        {message ? <SacredStatus tone="success" label="复习" message={message} /> : null}

        <View style={styles.statsGrid}>
          <StatCard label="待复习" value={summary.due} />
          <StatCard label="新加入" value={summary.newCount} />
          <StatCard label="复习中" value={summary.reviewCount} />
          <StatCard label="已掌握" value={summary.masteredCount} />
        </View>

        <View style={styles.statsGrid}>
          <StatCard label="词汇" value={summary.typeCounts.word} compact />
          <StatCard label="短语" value={summary.typeCounts.phrase} compact />
          <StatCard label="子主题" value={summary.typeCounts.subtheme} compact />
          <StatCard label="已暂停" value={summary.suspendedCount} compact />
        </View>

        {activeDueItem ? (
          <SacredPanel style={styles.reviewPanel}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleBlock}>
                <Text style={styles.eyebrow}>{ITEM_TYPE_LABELS[activeDueItem.itemType] || '学习项'}</Text>
                <Text style={styles.cardTitle}>{activeWord?.title || activeWord?.wordText || activeDueItem.itemId}</Text>
                {activeWord?.phonetic ? <Text style={styles.phonetic}>/{activeWord.phonetic}/</Text> : null}
              </View>
              <Text style={styles.dueText}>到期时间 {formatDueTime(activeDueItem.dueAt)}</Text>
            </View>

            {activeWord?.meaning ? <Text style={styles.meaning}>{activeWord.meaning}</Text> : null}

            <View style={styles.actionRow}>
              <SacredButton label="重来" variant="ghost" disabled={isReviewing} onPress={() => void handleReview('again')} />
              <SacredButton label="偏难" variant="secondary" disabled={isReviewing} onPress={() => void handleReview('hard')} />
              <SacredButton label="记住了" disabled={isReviewing} onPress={() => void handleReview('good')} />
              <SacredButton label="很轻松" variant="secondary" disabled={isReviewing} onPress={() => void handleReview('easy')} />
            </View>

            <View style={styles.actionRow}>
              <SacredButton label="标记掌握" variant="secondary" disabled={isReviewing} onPress={() => void handleMastered()} />
              <SacredButton label="暂停复习" variant="ghost" disabled={isReviewing} onPress={() => void handleSuspend()} />
              {activeWord?.sourceRecordId ? <SacredButton label="查看来源" variant="ghost" onPress={openSource} /> : null}
            </View>
          </SacredPanel>
        ) : (
          <SacredPanel style={styles.emptyPanel}>
            <Text style={styles.sectionTitle}>当前没有待复习项目</Text>
            <Text style={styles.body}>先在词汇详情页把词汇、短语或子主题加入学习，之后它们会自动进入这里。</Text>
          </SacredPanel>
        )}

        {words.length > 0 ? (
          <SacredPanel style={styles.listPanel}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>最近学习项目</Text>
              <Text style={styles.sectionMeta}>共 {words.length} 项</Text>
            </View>
            {words.slice(0, 12).map((word) => (
              <View key={word.itemId} style={styles.wordRow}>
                <View style={styles.wordCopy}>
                  <Text style={styles.wordTitle}>{word.title || word.wordText}</Text>
                  <Text style={styles.wordMeta}>{ITEM_TYPE_LABELS[word.itemType] || word.itemType} / {word.phonetic || '无音标'}</Text>
                </View>
                <Text style={styles.wordMeaning} numberOfLines={2}>{word.meaning || '暂无释义'}</Text>
              </View>
            ))}
          </SacredPanel>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function StatCard({ label, value, compact = false }: { label: string; value: number; compact?: boolean }) {
  return (
    <SacredPanel style={[styles.statCard, compact && styles.statCardCompact]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </SacredPanel>
  );
}

const ITEM_TYPE_LABELS: Record<string, string> = {
  word: '词汇',
  phrase: '短语',
  subtheme: '子主题'
};

const RATING_LABELS: Record<'again' | 'hard' | 'good' | 'easy', string> = {
  again: '重来',
  hard: '偏难',
  good: '记住了',
  easy: '很轻松'
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: sacredTheme.colors.background
  },
  content: {
    padding: 16,
    gap: 14
  },
  heroPanel: {
    padding: 16,
    gap: 10
  },
  eyebrow: {
    color: sacredTheme.colors.textDim,
    fontSize: 9,
    letterSpacing: 2,
    fontWeight: '700'
  },
  title: {
    color: sacredTheme.colors.text,
    fontSize: 24,
    fontWeight: '700'
  },
  body: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 20
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 10
  },
  statCard: {
    flex: 1,
    padding: 12,
    gap: 4,
    alignItems: 'center'
  },
  statCardCompact: {
    paddingVertical: 8
  },
  statValue: {
    color: sacredTheme.colors.text,
    fontSize: 19,
    fontWeight: '700'
  },
  statLabel: {
    color: sacredTheme.colors.textDim,
    fontSize: 11
  },
  reviewPanel: {
    padding: 16,
    gap: 12
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12
  },
  cardTitleBlock: {
    flex: 1,
    gap: 4
  },
  cardTitle: {
    color: sacredTheme.colors.text,
    fontSize: 20,
    fontWeight: '700'
  },
  phonetic: {
    color: sacredTheme.colors.primary,
    fontSize: 12
  },
  dueText: {
    color: sacredTheme.colors.textDim,
    fontSize: 11,
    maxWidth: 132,
    textAlign: 'right'
  },
  meaning: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 19
  },
  emptyPanel: {
    padding: 14,
    gap: 8
  },
  listPanel: {
    padding: 14,
    gap: 10
  },
  sectionHeader: {
    flexDirection: 'row',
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
  wordRow: {
    borderTopWidth: 1,
    borderTopColor: sacredTheme.colors.line,
    paddingTop: 10,
    gap: 5
  },
  wordCopy: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8
  },
  wordTitle: {
    flex: 1,
    color: sacredTheme.colors.text,
    fontSize: 13,
    fontWeight: '700'
  },
  wordMeta: {
    color: sacredTheme.colors.primary,
    fontSize: 10
  },
  wordMeaning: {
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 18
  }
});

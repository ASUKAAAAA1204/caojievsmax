import { useFocusEffect } from 'expo-router';
import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useLogStore } from '@/store/use-log-store';
import { SacredButton, SacredStatus } from '@/ui/sacred-components';
import { sacredTheme } from '@/ui/theme';

function formatContext(context: Record<string, unknown> | null): string {
  if (!context) {
    return '';
  }

  const entries = Object.entries(context);
  if (entries.length === 0) {
    return '';
  }

  return entries
    .slice(0, 6)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join('\n');
}

function levelStyle(level: string) {
  if (level === 'error') {
    return styles.levelError;
  }

  if (level === 'warn') {
    return styles.levelWarn;
  }

  return styles.levelInfo;
}

export function LogsScreenView() {
  const { logs, isLoading, isClearing, error, loadLogs, clearLogs } = useLogStore();

  useFocusEffect(
    React.useCallback(() => {
      void loadLogs();
    }, [loadLogs])
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <Text style={styles.kicker}>本地诊断</Text>
          <Text style={styles.title}>运行日志</Text>
          <Text style={styles.body}>
            这里记录生成、编辑、导出和异常链路，便于排查本地行为是否稳定。日志页保留工具属性，但视觉上尽量和主流程一致。
          </Text>
          <View style={styles.actionRow}>
            <SacredButton label={isLoading ? '刷新中' : '刷新日志'} variant="secondary" onPress={() => void loadLogs()} />
            <SacredButton label={isClearing ? '清空中' : '清空日志'} variant="ghost" onPress={() => void clearLogs()} disabled={isClearing} />
          </View>
        </View>

        {isLoading ? <SacredStatus label="同步" message="正在读取日志..." /> : null}
        {error ? <SacredStatus tone="error" message={error} /> : null}
        {!isLoading && logs.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>还没有日志</Text>
            <Text style={styles.emptyBody}>先执行生成、编辑或导出动作，日志会自动写入这里。</Text>
          </View>
        ) : null}

        {logs.map((log) => {
          const contextText = formatContext(log.context);

          return (
            <View key={log.id} style={styles.logCard}>
              <View style={styles.logHeader}>
                <Text style={[styles.levelBadge, levelStyle(log.level)]}>{LEVEL_LABELS[log.level] || log.level.toUpperCase()}</Text>
                <Text style={styles.timestamp}>{log.createdAt}</Text>
              </View>
              <Text style={styles.event}>{log.event}</Text>
              <Text style={styles.message}>{log.message}</Text>
              {contextText ? <Text style={styles.context}>{contextText}</Text> : null}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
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
  hero: {
    backgroundColor: sacredTheme.colors.panelStrong,
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.md,
    padding: 16,
    gap: 10
  },
  kicker: {
    color: sacredTheme.colors.textDim,
    fontSize: 10,
    fontWeight: '700'
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: sacredTheme.colors.text
  },
  body: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 20
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  emptyState: {
    backgroundColor: sacredTheme.colors.panel,
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.md,
    padding: 16,
    gap: 10
  },
  emptyTitle: {
    color: sacredTheme.colors.text,
    fontSize: 18,
    fontWeight: '700'
  },
  emptyBody: {
    color: sacredTheme.colors.textSoft,
    fontSize: 14,
    lineHeight: 21
  },
  logCard: {
    backgroundColor: sacredTheme.colors.panelStrong,
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.md,
    padding: 16,
    gap: 8
  },
  logHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12
  },
  levelBadge: {
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: sacredTheme.radius.sm,
    overflow: 'hidden'
  },
  levelInfo: {
    color: sacredTheme.colors.primary,
    backgroundColor: 'rgba(159,186,211,0.2)'
  },
  levelWarn: {
    color: sacredTheme.colors.accent,
    backgroundColor: 'rgba(234,210,168,0.26)'
  },
  levelError: {
    color: sacredTheme.colors.danger,
    backgroundColor: 'rgba(200,107,107,0.18)'
  },
  timestamp: {
    color: sacredTheme.colors.textDim,
    fontSize: 12
  },
  event: {
    color: sacredTheme.colors.text,
    fontSize: 14,
    fontWeight: '700'
  },
  message: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 19
  },
  context: {
    color: sacredTheme.colors.textDim,
    fontSize: 12,
    lineHeight: 18
  }
});

const LEVEL_LABELS: Record<string, string> = {
  info: '信息',
  warn: '警告',
  error: '错误'
};

import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PhraseRecord } from '@/features/records/types';
import { sacredTheme } from './theme';

type RecordListItemProps = {
  record: PhraseRecord;
  onPress: () => void;
  onToggleCollect: () => void;
};

export function RecordListItem({ record, onPress, onToggleCollect }: RecordListItemProps) {
  return (
    <View style={styles.card}>
      <Pressable onPress={onPress} style={styles.mainButton} accessibilityRole="button" hitSlop={8}>
        <View style={styles.header}>
          <Text style={styles.title}>{record.center.chinese}</Text>
          <Text style={styles.updatedAt}>{record.updatedAt.slice(0, 10)}</Text>
        </View>
        <Text style={styles.subtitle}>{record.center.pinyin}</Text>
        <Text style={styles.hint}>{record.center.hint}</Text>
        <Text style={styles.meta}>
          {record.groups.length} 组词条 · 主题 {record.meta.matchedTheme || '未标记'}
        </Text>
      </Pressable>
      <Pressable
        onPress={onToggleCollect}
        style={({ pressed }) => [styles.collectButton, record.isCollected && styles.collectButtonActive, pressed && styles.collectButtonPressed]}
        accessibilityRole="button"
        accessibilityState={{ selected: record.isCollected }}
        hitSlop={8}
      >
        <Text style={[styles.collectButtonText, record.isCollected && styles.collectButtonTextActive]}>
          {record.isCollected ? '已收藏' : '收藏'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    padding: 12,
    gap: 9,
    shadowColor: sacredTheme.colors.glow,
    shadowOpacity: 0.14,
    shadowRadius: 10
  },
  mainButton: {
    gap: 4
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12
  },
  title: {
    color: sacredTheme.colors.text,
    fontSize: 16,
    fontWeight: '700'
  },
  updatedAt: {
    color: sacredTheme.colors.textDim,
    fontSize: 12
  },
  subtitle: {
    color: sacredTheme.colors.primary,
    fontSize: 12
  },
  hint: {
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 17
  },
  meta: {
    color: sacredTheme.colors.textDim,
    fontSize: 12
  },
  collectButton: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(159,186,211,0.18)',
    borderWidth: 1,
    borderColor: sacredTheme.colors.lineStrong
  },
  collectButtonActive: {
    backgroundColor: 'rgba(234,210,168,0.32)'
  },
  collectButtonPressed: {
    transform: [{ translateY: 1 }],
    opacity: 0.86
  },
  collectButtonText: {
    color: sacredTheme.colors.primary,
    fontSize: 12,
    fontWeight: '600'
  },
  collectButtonTextActive: {
    color: sacredTheme.colors.text
  }
});

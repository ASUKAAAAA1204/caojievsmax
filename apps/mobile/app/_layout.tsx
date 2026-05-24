import { Stack } from 'expo-router';
import React from 'react';
import { sacredTheme } from '@/ui/theme';

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: sacredTheme.colors.background },
        headerTintColor: sacredTheme.colors.text,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: sacredTheme.colors.background }
      }}
    >
      <Stack.Screen name="index" options={{ title: '中文词组工具' }} />
      <Stack.Screen name="library" options={{ title: '历史与收藏' }} />
      <Stack.Screen name="learning" options={{ title: '学习队列' }} />
      <Stack.Screen name="logs" options={{ title: '运行日志' }} />
      <Stack.Screen name="record/[id]" options={{ title: '记录详情' }} />
      <Stack.Screen name="record/[id]/word/[wordId]" options={{ title: '词汇详情' }} />
      <Stack.Screen name="mindmap/[recordId]" options={{ title: '脑图' }} />
    </Stack>
  );
}

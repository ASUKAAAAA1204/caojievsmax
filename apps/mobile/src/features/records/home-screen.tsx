import { useRouter } from 'expo-router';
import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { SacredButton, SacredInput, SacredPanel, SacredStatus } from '@/ui/sacred-components';
import { sacredTheme } from '@/ui/theme';
import { generateAndSavePhraseRecord } from '@/services/generate-record-service';

export function HomeScreenView() {
  const router = useRouter();
  const [query, setQuery] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [isGenerating, setIsGenerating] = React.useState(false);

  async function handleGenerate(): Promise<void> {
    setIsGenerating(true);
    setError(null);

    try {
      const record = await generateAndSavePhraseRecord(query);
      setQuery('');
      router.push(`/record/${record.id}`);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '生成失败，请稍后重试');
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <CompactShellHero />

        <SacredPanel style={styles.panel}>
          <Text style={styles.panelTitle}>输入中心词</Text>
          <SacredInput
            label="主题输入"
            placeholder="示例：数字鸿沟、非遗保护、心理健康、职业规划"
            value={query}
            onChangeText={setQuery}
            editable={!isGenerating}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.helper}>
            输入后生成主题词、子主题、词汇与短语。结果会落到记录详情页继续浏览和编辑。
          </Text>
          {error ? <SacredStatus tone="error" message={error} /> : null}
          <View style={styles.actionRow}>
            <SacredButton label={isGenerating ? '生成中' : '开始生成'} onPress={() => void handleGenerate()} active={isGenerating} />
            <SacredButton label="学习队列" variant="secondary" onPress={() => router.push('/learning' as never)} />
            <SacredButton label="历史记录" variant="secondary" onPress={() => router.push('/library')} />
            <SacredButton label="运行日志" variant="ghost" onPress={() => router.push('/logs' as never)} />
          </View>
        </SacredPanel>

        <SacredPanel style={styles.panel}>
          <Text style={styles.panelTitle}>工作台</Text>
          <View style={styles.metricGrid}>
            <MetricTile label="生成结构" value="3 子主题" />
            <MetricTile label="每组内容" value="5 词 + 5 短语" />
            <MetricTile label="运行模式" value="离线优先" />
            <MetricTile label="输出能力" value="HTML / PDF" />
          </View>
        </SacredPanel>
      </ScrollView>
    </SafeAreaView>
  );
}

function MetricTile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricTile}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function CompactShellHero() {
  return (
      <View style={styles.heroShell}>
        <View style={styles.heroGrid} />
        <View style={styles.heroGlow} />
        <View style={styles.heroCenter}>
          <Text style={styles.kicker}>离线词组生成</Text>
          <Text style={styles.title}>WXWordTool</Text>
          <Text style={styles.subtitle}>
            围绕一个主题词，快速生成子主题、词汇和短语，并继续进入详情页浏览、编辑和加入学习。
          </Text>
        </View>
      </View>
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
  heroShell: {
    minHeight: 148,
    borderRadius: 12,
    backgroundColor: sacredTheme.colors.panelStrong,
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    overflow: 'hidden',
    justifyContent: 'center',
    padding: 12,
    position: 'relative'
  },
  heroGrid: {
    ...StyleSheet.absoluteFillObject,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderColor: 'rgba(159,186,211,0.14)'
  },
  heroGlow: {
    position: 'absolute',
    right: -18,
    top: -26,
    width: 140,
    height: 140,
    borderRadius: 140,
    backgroundColor: 'rgba(234,210,168,0.36)'
  },
  heroCenter: {
    alignItems: 'flex-start',
    justifyContent: 'center',
    gap: 8,
    flex: 1
  },
  kicker: {
    color: sacredTheme.colors.textDim,
    fontSize: 10,
    fontWeight: '700'
  },
  title: {
    color: sacredTheme.colors.text,
    fontSize: 24,
    fontWeight: '700'
  },
  subtitle: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 20,
    maxWidth: 300
  },
  panel: {
    padding: 14,
    gap: 8
  },
  panelTitle: {
    color: sacredTheme.colors.text,
    fontSize: 16,
    fontWeight: '600'
  },
  helper: {
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 17
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  metricTile: {
    width: '48%',
    borderWidth: 1,
    borderColor: sacredTheme.colors.line,
    borderRadius: sacredTheme.radius.sm,
    backgroundColor: 'rgba(255,255,255,0.72)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4
  },
  metricLabel: {
    color: sacredTheme.colors.textDim,
    fontSize: 11
  },
  metricValue: {
    color: sacredTheme.colors.text,
    fontSize: 14,
    fontWeight: '700'
  }
});

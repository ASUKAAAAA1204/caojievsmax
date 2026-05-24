import { useFocusEffect, useRouter } from 'expo-router';
import React from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useLibraryStore } from '@/store/use-library-store';
import { RecordListItem } from '@/ui/record-list-item';
import { SacredButton, SacredInput, SacredPanel, SacredStatus } from '@/ui/sacred-components';
import { sacredTheme } from '@/ui/theme';

export function LibraryScreenView() {
  const router = useRouter();
  const {
    records,
    collectedOnly,
    search,
    hydrated,
    isLoading,
    error,
    loadRecords,
    setCollectedOnly,
    setSearch,
    clearSearch,
    toggleCollect
  } = useLibraryStore();
  const [searchInput, setSearchInput] = React.useState(search);

  useFocusEffect(
    React.useCallback(() => {
      void loadRecords();
    }, [loadRecords])
  );

  React.useEffect(() => {
    setSearchInput(search);
  }, [search]);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== search) {
        void setSearch(searchInput);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [search, searchInput, setSearch]);

  function handleClearSearch(): void {
    setSearchInput('');
    void clearSearch();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <SacredPanel>
          <Text style={styles.title}>历史与收藏</Text>
          <Text style={styles.body}>
            在这里回看生成过的主题记录，也可以只筛选收藏内容，作为后续学习和修订入口。
          </Text>
          <View style={styles.filterRow}>
            <SacredButton label="全部记录" variant="secondary" active={!collectedOnly} onPress={() => void setCollectedOnly(false)} />
            <SacredButton label="仅看收藏" variant="secondary" active={collectedOnly} onPress={() => void setCollectedOnly(true)} />
          </View>
          <View style={styles.searchBox}>
            <SacredInput
              containerStyle={styles.searchInput}
              label="检索"
              value={searchInput}
              onChangeText={setSearchInput}
              placeholder="搜索中文、拼音或提示词"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchInput ? <SacredButton label="清空" variant="ghost" onPress={handleClearSearch} /> : null}
          </View>
        </SacredPanel>

        {isLoading ? <SacredStatus label="SYNC" message="正在读取本地记录..." /> : null}
        {error ? <SacredStatus tone="error" message={error} /> : null}
        {!isLoading && hydrated && records.length === 0 ? (
          <SacredPanel style={styles.emptyState}>
            <Text style={styles.emptyTitle}>{search ? '没有匹配的记录' : '当前没有可展示的记录'}</Text>
            <Text style={styles.emptyBody}>
              {search
                ? '尝试缩短关键词，或者改搜中文中心词、拼音和提示词。'
                : '先切回“全部记录”查看本地数据。等生成服务继续完善后，这里会显示更多真实历史记录。'}
            </Text>
          </SacredPanel>
        ) : null}

        {records.map((record) => (
          <RecordListItem
            key={record.id}
            record={record}
            onPress={() => router.push(`/record/${record.id}`)}
            onToggleCollect={() => void toggleCollect(record.id)}
          />
        ))}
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
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: sacredTheme.colors.text
  },
  body: {
    color: sacredTheme.colors.textSoft,
    fontSize: 13,
    lineHeight: 20
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  searchInput: {
    flex: 1
  },
  emptyState: {
    gap: 10
  },
  emptyTitle: {
    color: sacredTheme.colors.text,
    fontSize: 15,
    fontWeight: '700'
  },
  emptyBody: {
    color: sacredTheme.colors.textSoft,
    fontSize: 12,
    lineHeight: 19
  }
});

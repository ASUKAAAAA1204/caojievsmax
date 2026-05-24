import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { WordDetailScreenView } from '@/features/records/word-detail-screen';

export default function WordDetailScreen() {
  const { id, wordId } = useLocalSearchParams<{ id: string; wordId: string }>();

  return <WordDetailScreenView recordId={id} wordId={wordId} />;
}

import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { RecordDetailScreenView } from '@/features/records/record-detail-screen';

export default function RecordDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <RecordDetailScreenView recordId={id} />;
}

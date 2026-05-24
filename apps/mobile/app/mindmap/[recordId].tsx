import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { MindmapScreenView } from '@/features/mindmap/mindmap-screen';

export default function MindmapScreen() {
  const { recordId } = useLocalSearchParams<{ recordId: string }>();

  return <MindmapScreenView recordId={recordId} />;
}

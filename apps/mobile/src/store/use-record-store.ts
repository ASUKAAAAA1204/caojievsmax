import { create } from 'zustand';

import type { PhraseRecord } from '@/features/records/types';
import { getPhraseRecord, savePhraseRecord, toggleCollectPhraseRecord } from '@/services/phrase-record-service';

type RecordStore = {
  record: PhraseRecord | null;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  loadRecord: (recordId: string) => Promise<void>;
  toggleCollect: () => Promise<void>;
  saveRecord: (record: PhraseRecord) => Promise<void>;
};

export const useRecordStore = create<RecordStore>((set, get) => ({
  record: null,
  isLoading: false,
  isSaving: false,
  error: null,
  loadRecord: async (recordId: string) => {
    set({ isLoading: true, error: null });

    try {
      const record = await getPhraseRecord(recordId);
      set({
        record,
        isLoading: false
      });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : '加载记录失败'
      });
    }
  },
  toggleCollect: async () => {
    const record = get().record;

    if (!record) {
      return;
    }

    try {
      const updatedRecord = await toggleCollectPhraseRecord(record.id, !record.isCollected);
      set({ record: updatedRecord, error: null });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '更新收藏状态失败'
      });
    }
  },
  saveRecord: async (record: PhraseRecord) => {
    set({ isSaving: true, error: null });

    try {
      const savedRecord = await savePhraseRecord(record);
      set({
        record: savedRecord,
        isSaving: false,
        error: null
      });
    } catch (error) {
      set({
        isSaving: false,
        error: error instanceof Error ? error.message : '保存记录失败'
      });
    }
  }
}));

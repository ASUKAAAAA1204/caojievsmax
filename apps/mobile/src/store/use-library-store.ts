import { create } from 'zustand';

import type { PhraseRecord } from '@/features/records/types';
import { listPhraseRecords, toggleCollectPhraseRecord } from '@/services/phrase-record-service';

type LibraryStore = {
  records: PhraseRecord[];
  collectedOnly: boolean;
  search: string;
  hydrated: boolean;
  isLoading: boolean;
  error: string | null;
  loadRecords: () => Promise<void>;
  setCollectedOnly: (nextValue: boolean) => Promise<void>;
  setSearch: (nextValue: string) => Promise<void>;
  clearSearch: () => Promise<void>;
  toggleCollect: (recordId: string) => Promise<void>;
};

function sortRecords(records: PhraseRecord[]): PhraseRecord[] {
  return [...records].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export const useLibraryStore = create<LibraryStore>((set, get) => ({
  records: [],
  collectedOnly: false,
  search: '',
  hydrated: false,
  isLoading: false,
  error: null,
  loadRecords: async () => {
    set({ isLoading: true, error: null });

    try {
      const records = await listPhraseRecords({
        collectedOnly: get().collectedOnly,
        search: get().search
      });
      set({
        records,
        hydrated: true,
        isLoading: false
      });
    } catch (error) {
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : '加载记录失败'
      });
    }
  },
  setCollectedOnly: async (nextValue: boolean) => {
    set({ collectedOnly: nextValue });
    await get().loadRecords();
  },
  setSearch: async (nextValue: string) => {
    set({ search: nextValue });
    await get().loadRecords();
  },
  clearSearch: async () => {
    set({ search: '' });
    await get().loadRecords();
  },
  toggleCollect: async (recordId: string) => {
    const currentRecord = get().records.find((record) => record.id === recordId);

    if (!currentRecord) {
      return;
    }

    try {
      const updatedRecord = await toggleCollectPhraseRecord(recordId, !currentRecord.isCollected);

      if (get().collectedOnly && !updatedRecord.isCollected) {
        set((state) => ({
          records: state.records.filter((record) => record.id !== recordId)
        }));
        return;
      }

      set((state) => ({
        records: sortRecords(
          state.records.map((record) => (record.id === updatedRecord.id ? updatedRecord : record))
        )
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : '更新收藏状态失败'
      });
    }
  }
}));

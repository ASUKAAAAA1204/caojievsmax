import { create } from 'zustand';

import { deleteAllAppLogs, getRecentAppLogs, type ParsedAppLogRecord } from '@/services/app-log-service';

type LogStore = {
  logs: ParsedAppLogRecord[];
  isLoading: boolean;
  isClearing: boolean;
  error: string | null;
  loadLogs: () => Promise<void>;
  clearLogs: () => Promise<void>;
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export const useLogStore = create<LogStore>((set) => ({
  logs: [],
  isLoading: false,
  isClearing: false,
  error: null,
  loadLogs: async () => {
    set({ isLoading: true, error: null });

    try {
      const logs = await getRecentAppLogs(200);
      set({
        logs,
        isLoading: false
      });
    } catch (error) {
      set({
        isLoading: false,
        error: getErrorMessage(error, 'Failed to load logs')
      });
    }
  },
  clearLogs: async () => {
    set({ isClearing: true, error: null });

    try {
      await deleteAllAppLogs();
      set({
        logs: [],
        isClearing: false
      });
    } catch (error) {
      set({
        isClearing: false,
        error: getErrorMessage(error, 'Failed to clear logs')
      });
    }
  }
}));

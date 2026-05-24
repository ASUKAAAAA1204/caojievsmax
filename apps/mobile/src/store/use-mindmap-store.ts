import { create } from 'zustand';

import type { MindmapDraft, MindmapTemplateId } from '@/features/mindmap/types';
import { loadMindmapDraft, saveMindmapDraft, updateMindmapTemplate } from '@/services/mindmap-service';

const domain = require('@wxwordtool/domain');
const {
  addDraftGroup,
  addDraftWord,
  removeDraftGroup,
  removeDraftWord,
  updateDraftGroupTitle,
  updateDraftRoot,
  updateDraftWord
} = domain.mindmap;

type RootPatch = {
  rootTitle?: string;
  rootSubtitle?: string;
  rootHint?: string;
};

type WordPatch = {
  text?: string;
  note?: string;
  pinyin?: string;
};

type MindmapStore = {
  draft: MindmapDraft | null;
  isLoading: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  error: string | null;
  loadDraft: (recordId: string) => Promise<void>;
  saveDraft: () => Promise<void>;
  selectTemplate: (recordId: string, templateId: MindmapTemplateId) => Promise<void>;
  updateRoot: (patch: RootPatch) => void;
  updateGroupTitle: (groupId: string, title: string) => void;
  updateWord: (groupId: string, itemId: string, patch: WordPatch) => void;
  addGroup: () => void;
  removeGroup: (groupId: string) => void;
  addWord: (groupId: string) => void;
  removeWord: (groupId: string, itemId: string) => void;
};

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export const useMindmapStore = create<MindmapStore>((set, get) => ({
  draft: null,
  isLoading: false,
  isSaving: false,
  hasUnsavedChanges: false,
  error: null,
  loadDraft: async (recordId: string) => {
    set({ isLoading: true, error: null, hasUnsavedChanges: false });

    try {
      const draft = await loadMindmapDraft(recordId);
      set({
        draft,
        isLoading: false,
        hasUnsavedChanges: false
      });
    } catch (error) {
      set({
        isLoading: false,
        error: getErrorMessage(error, 'Failed to load mindmap')
      });
    }
  },
  saveDraft: async () => {
    const draft = get().draft;

    if (!draft) {
      return;
    }

    set({ isSaving: true, error: null });

    try {
      const savedDraft = await saveMindmapDraft(draft);
      set({
        draft: savedDraft,
        isSaving: false,
        hasUnsavedChanges: false
      });
    } catch (error) {
      set({
        isSaving: false,
        error: getErrorMessage(error, 'Failed to save mindmap')
      });
    }
  },
  selectTemplate: async (recordId: string, templateId: MindmapTemplateId) => {
    set({ isSaving: true, error: null });

    try {
      const draft = await updateMindmapTemplate(recordId, templateId);
      set({
        draft,
        isSaving: false,
        hasUnsavedChanges: false
      });
    } catch (error) {
      set({
        isSaving: false,
        error: getErrorMessage(error, 'Failed to save template')
      });
    }
  },
  updateRoot: (patch: RootPatch) => {
    const draft = get().draft;
    if (!draft) {
      return;
    }

    set({
      draft: updateDraftRoot(draft, patch),
      hasUnsavedChanges: true,
      error: null
    });
  },
  updateGroupTitle: (groupId: string, title: string) => {
    const draft = get().draft;
    if (!draft) {
      return;
    }

    set({
      draft: updateDraftGroupTitle(draft, groupId, title),
      hasUnsavedChanges: true,
      error: null
    });
  },
  updateWord: (groupId: string, itemId: string, patch: WordPatch) => {
    const draft = get().draft;
    if (!draft) {
      return;
    }

    set({
      draft: updateDraftWord(draft, groupId, itemId, patch),
      hasUnsavedChanges: true,
      error: null
    });
  },
  addGroup: () => {
    const draft = get().draft;
    if (!draft) {
      return;
    }

    try {
      set({
        draft: addDraftGroup(draft),
        hasUnsavedChanges: true,
        error: null
      });
    } catch (error) {
      set({
        error: getErrorMessage(error, 'Failed to add group')
      });
    }
  },
  removeGroup: (groupId: string) => {
    const draft = get().draft;
    if (!draft) {
      return;
    }

    try {
      set({
        draft: removeDraftGroup(draft, groupId),
        hasUnsavedChanges: true,
        error: null
      });
    } catch (error) {
      set({
        error: getErrorMessage(error, 'Failed to remove group')
      });
    }
  },
  addWord: (groupId: string) => {
    const draft = get().draft;
    if (!draft) {
      return;
    }

    try {
      set({
        draft: addDraftWord(draft, groupId),
        hasUnsavedChanges: true,
        error: null
      });
    } catch (error) {
      set({
        error: getErrorMessage(error, 'Failed to add item')
      });
    }
  },
  removeWord: (groupId: string, itemId: string) => {
    const draft = get().draft;
    if (!draft) {
      return;
    }

    try {
      set({
        draft: removeDraftWord(draft, groupId, itemId),
        hasUnsavedChanges: true,
        error: null
      });
    } catch (error) {
      set({
        error: getErrorMessage(error, 'Failed to remove item')
      });
    }
  }
}));

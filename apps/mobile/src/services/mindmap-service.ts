import { createMindmapDraftFromRecord } from '@/features/mindmap/draft-builder';
import { buildMindmapContentVersion, type MindmapDraft, type MindmapTemplateId } from '@/features/mindmap/types';
import { logError, logInfo } from '@/services/logger-service';
import { getPhraseRecord } from '@/services/phrase-record-service';
import { mindmapDraftRepository } from '@/storage/mindmap-draft-repository';

export async function loadMindmapDraft(recordId: string): Promise<MindmapDraft> {
  await logInfo('mindmap.load.start', 'Loading mindmap draft', {
    recordId
  });

  try {
    const record = await getPhraseRecord(recordId);

    if (!record) {
      throw new Error('Record not found');
    }

    const currentContentVersion = buildMindmapContentVersion(record);
    const savedDraft = await mindmapDraftRepository.getByRecordId(recordId);

    if (savedDraft && savedDraft.contentVersion === currentContentVersion) {
      await logInfo('mindmap.load.hit', 'Loaded existing mindmap draft', {
        recordId,
        templateId: savedDraft.templateId
      });
      return savedDraft;
    }

    const freshDraft = createMindmapDraftFromRecord(record, savedDraft?.templateId);
    const persistedDraft = await mindmapDraftRepository.save(freshDraft);

    await logInfo('mindmap.load.rebuild', 'Rebuilt and saved mindmap draft', {
      recordId,
      templateId: persistedDraft.templateId,
      groupCount: persistedDraft.groups.length
    });

    return persistedDraft;
  } catch (error) {
    await logError('mindmap.load.failure', 'Failed to load mindmap draft', {
      recordId,
      error: error instanceof Error ? error.message : 'unknown mindmap load failure'
    });
    throw error;
  }
}

export async function saveMindmapDraft(draft: MindmapDraft): Promise<MindmapDraft> {
  await logInfo('mindmap.save.start', 'Saving mindmap draft', {
    recordId: draft.recordId,
    templateId: draft.templateId,
    groupCount: draft.groups.length
  });

  try {
    const savedDraft = await mindmapDraftRepository.save({
      ...draft,
      updatedAt: new Date().toISOString()
    });

    await logInfo('mindmap.save.success', 'Saved mindmap draft', {
      recordId: savedDraft.recordId,
      templateId: savedDraft.templateId,
      groupCount: savedDraft.groups.length
    });

    return savedDraft;
  } catch (error) {
    await logError('mindmap.save.failure', 'Failed to save mindmap draft', {
      recordId: draft.recordId,
      error: error instanceof Error ? error.message : 'unknown mindmap save failure'
    });
    throw error;
  }
}

export async function updateMindmapTemplate(recordId: string, templateId: MindmapTemplateId): Promise<MindmapDraft> {
  await logInfo('mindmap.template.start', 'Updating mindmap template', {
    recordId,
    templateId
  });

  try {
    const currentDraft = await loadMindmapDraft(recordId);
    const savedDraft = await saveMindmapDraft({
      ...currentDraft,
      templateId
    });

    await logInfo('mindmap.template.success', 'Updated mindmap template', {
      recordId,
      templateId: savedDraft.templateId
    });

    return savedDraft;
  } catch (error) {
    await logError('mindmap.template.failure', 'Failed to update mindmap template', {
      recordId,
      templateId,
      error: error instanceof Error ? error.message : 'unknown mindmap template failure'
    });
    throw error;
  }
}

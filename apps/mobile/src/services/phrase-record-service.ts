import type { PhraseRecord, PhraseRecordListQuery } from '@/features/records/types';

import { logError, logInfo } from '@/services/logger-service';
import { phraseRecordRepository } from '@/storage/phrase-record-repository';

export async function listPhraseRecords(query: PhraseRecordListQuery = {}): Promise<PhraseRecord[]> {
  try {
    const records = await phraseRecordRepository.list(query);
    await logInfo('record.list.success', 'Loaded record list', {
      collectedOnly: Boolean(query.collectedOnly),
      resultCount: records.length,
      hasSearch: Boolean(query.search?.trim())
    });
    return records;
  } catch (error) {
    await logError('record.list.failure', 'Failed to load record list', {
      collectedOnly: Boolean(query.collectedOnly),
      hasSearch: Boolean(query.search?.trim()),
      error: error instanceof Error ? error.message : 'unknown record list failure'
    });
    throw error;
  }
}

export async function getPhraseRecord(recordId: string): Promise<PhraseRecord | null> {
  try {
    const record = await phraseRecordRepository.getById(recordId);
    await logInfo('record.load.success', 'Loaded record detail', {
      recordId,
      found: Boolean(record)
    });
    return record;
  } catch (error) {
    await logError('record.load.failure', 'Failed to load record detail', {
      recordId,
      error: error instanceof Error ? error.message : 'unknown record load failure'
    });
    throw error;
  }
}

export async function toggleCollectPhraseRecord(recordId: string, nextValue: boolean): Promise<PhraseRecord> {
  try {
    const record = await phraseRecordRepository.toggleCollect(recordId, nextValue);
    await logInfo('record.collect.success', 'Updated collect status', {
      recordId,
      isCollected: record.isCollected
    });
    return record;
  } catch (error) {
    await logError('record.collect.failure', 'Failed to update collect status', {
      recordId,
      nextValue,
      error: error instanceof Error ? error.message : 'unknown collect update failure'
    });
    throw error;
  }
}

export async function savePhraseRecord(record: PhraseRecord): Promise<PhraseRecord> {
  const nextRecord: PhraseRecord = {
    ...record,
    updatedAt: new Date().toISOString()
  };

  try {
    const savedRecord = await phraseRecordRepository.save(nextRecord);
    await logInfo('record.save.success', 'Saved record changes', {
      recordId: savedRecord.id,
      groupCount: savedRecord.groups.length
    });
    return savedRecord;
  } catch (error) {
    await logError('record.save.failure', 'Failed to save record changes', {
      recordId: record.id,
      error: error instanceof Error ? error.message : 'unknown record save failure'
    });
    throw error;
  }
}

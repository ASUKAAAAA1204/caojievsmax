import type { PhraseRecord } from '@/features/records/types';
import { buildLocalPhraseRecord } from '@/features/records/generator';
import { logError, logInfo } from '@/services/logger-service';
import { phraseRecordRepository } from '@/storage/phrase-record-repository';

export async function generateAndSavePhraseRecord(query: string): Promise<PhraseRecord> {
  await logInfo('record.generate.start', 'Generating phrase record locally', {
    queryLength: query.trim().length
  });

  try {
    const record = buildLocalPhraseRecord(query);
    const savedRecord = await phraseRecordRepository.save(record);

    await logInfo('record.generate.success', 'Generated and saved phrase record', {
      recordId: savedRecord.id,
      matchedTheme: savedRecord.meta.matchedTheme,
      groupCount: savedRecord.groups.length
    });

    return savedRecord;
  } catch (error) {
    await logError('record.generate.failure', 'Failed to generate phrase record', {
      queryLength: query.trim().length,
      error: error instanceof Error ? error.message : 'unknown generation failure'
    });
    throw error;
  }
}

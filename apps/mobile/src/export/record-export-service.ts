import * as FileSystem from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import type { PhraseRecord } from '@/features/records/types';
import { logError, logInfo, logWarn } from '@/services/logger-service';
import { saveExportRecord } from '@/storage/export-repository';

import { buildRecordHtmlDocument } from './record-html-builder';

type ExportFormat = 'html' | 'pdf';

export type RecordExportResult = {
  format: ExportFormat;
  uri: string;
  shared: boolean;
};

function ensureDocumentDirectory(): string {
  if (!FileSystem.documentDirectory) {
    throw new Error('Current device does not support document export');
  }

  return FileSystem.documentDirectory;
}

function sanitizeFileName(value: string): string {
  return value.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-').slice(0, 48) || 'wxwordtool-record';
}

async function ensureExportDirectory(): Promise<string> {
  const root = ensureDocumentDirectory();
  const exportDirectory = `${root}exports/`;
  const info = await FileSystem.getInfoAsync(exportDirectory);

  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(exportDirectory, { intermediates: true });
  }

  return exportDirectory;
}

async function shareIfAvailable(uri: string, mimeType: string): Promise<boolean> {
  const available = await isAvailableAsync();

  if (!available) {
    await logWarn('record.export.share.unavailable', 'System share is unavailable for record export', {
      uri,
      mimeType
    });
    return false;
  }

  await shareAsync(uri, {
    mimeType,
    dialogTitle: 'Export record'
  });

  return true;
}

export async function exportRecordAsHtml(record: PhraseRecord): Promise<RecordExportResult> {
  await logInfo('record.export.html.start', 'Starting HTML export for record', {
    recordId: record.id,
    groupCount: record.groups.length
  });

  const html = buildRecordHtmlDocument(record);
  const directory = await ensureExportDirectory();
  const fileName = `${sanitizeFileName(record.center.chinese)}-${Date.now()}.html`;
  const uri = `${directory}${fileName}`;

  try {
    await FileSystem.writeAsStringAsync(uri, html, {
      encoding: FileSystem.EncodingType.UTF8
    });
    await saveExportRecord({
      recordId: record.id,
      type: 'html',
      fileUri: uri
    });

    const shared = await shareIfAvailable(uri, 'text/html');

    await logInfo('record.export.html.success', 'Finished HTML export for record', {
      recordId: record.id,
      uri,
      shared
    });

    return {
      format: 'html',
      uri,
      shared
    };
  } catch (error) {
    await logError('record.export.html.failure', 'Failed HTML export for record', {
      recordId: record.id,
      error: error instanceof Error ? error.message : 'unknown html export failure'
    });
    throw error;
  }
}

export async function exportRecordAsPdf(record: PhraseRecord): Promise<RecordExportResult> {
  await logInfo('record.export.pdf.start', 'Starting PDF export for record', {
    recordId: record.id,
    groupCount: record.groups.length
  });

  const html = buildRecordHtmlDocument(record);
  const directory = await ensureExportDirectory();
  const fileName = `${sanitizeFileName(record.center.chinese)}-${Date.now()}.pdf`;
  const destinationUri = `${directory}${fileName}`;

  try {
    const result = await printToFileAsync({
      html,
      width: 794,
      height: 1123
    });

    await FileSystem.copyAsync({
      from: result.uri,
      to: destinationUri
    });
    await saveExportRecord({
      recordId: record.id,
      type: 'pdf',
      fileUri: destinationUri
    });

    const shared = await shareIfAvailable(destinationUri, 'application/pdf');

    await logInfo('record.export.pdf.success', 'Finished PDF export for record', {
      recordId: record.id,
      uri: destinationUri,
      shared
    });

    return {
      format: 'pdf',
      uri: destinationUri,
      shared
    };
  } catch (error) {
    await logError('record.export.pdf.failure', 'Failed PDF export for record', {
      recordId: record.id,
      error: error instanceof Error ? error.message : 'unknown pdf export failure'
    });
    throw error;
  }
}

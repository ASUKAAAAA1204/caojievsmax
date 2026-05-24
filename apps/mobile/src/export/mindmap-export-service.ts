import * as FileSystem from 'expo-file-system';
import { printToFileAsync } from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import type { MindmapDraft } from '@/features/mindmap/types';
import { logError, logInfo, logWarn } from '@/services/logger-service';
import { saveExportRecord } from '@/storage/export-repository';

import { buildMindmapHtmlDocument } from './mindmap-html-builder';

type ExportFormat = 'html' | 'pdf';

export type MindmapExportResult = {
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
  return value.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-').slice(0, 48) || 'wxwordtool-mindmap';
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
    await logWarn('mindmap.export.share.unavailable', 'System share is unavailable for mindmap export', {
      uri,
      mimeType
    });
    return false;
  }

  await shareAsync(uri, {
    mimeType,
    dialogTitle: 'Export mindmap'
  });

  return true;
}

export async function exportMindmapAsHtml(draft: MindmapDraft): Promise<MindmapExportResult> {
  await logInfo('mindmap.export.html.start', 'Starting HTML export for mindmap', {
    recordId: draft.recordId,
    groupCount: draft.groups.length,
    templateId: draft.templateId
  });

  const html = buildMindmapHtmlDocument(draft);
  const directory = await ensureExportDirectory();
  const fileName = `${sanitizeFileName(draft.rootTitle)}-mindmap-${Date.now()}.html`;
  const uri = `${directory}${fileName}`;

  try {
    await FileSystem.writeAsStringAsync(uri, html, {
      encoding: FileSystem.EncodingType.UTF8
    });
    await saveExportRecord({
      recordId: draft.recordId,
      type: 'html',
      fileUri: uri
    });

    const shared = await shareIfAvailable(uri, 'text/html');

    await logInfo('mindmap.export.html.success', 'Finished HTML export for mindmap', {
      recordId: draft.recordId,
      uri,
      shared
    });

    return {
      format: 'html',
      uri,
      shared
    };
  } catch (error) {
    await logError('mindmap.export.html.failure', 'Failed HTML export for mindmap', {
      recordId: draft.recordId,
      error: error instanceof Error ? error.message : 'unknown html export failure'
    });
    throw error;
  }
}

export async function exportMindmapAsPdf(draft: MindmapDraft): Promise<MindmapExportResult> {
  await logInfo('mindmap.export.pdf.start', 'Starting PDF export for mindmap', {
    recordId: draft.recordId,
    groupCount: draft.groups.length,
    templateId: draft.templateId
  });

  const html = buildMindmapHtmlDocument(draft);
  const directory = await ensureExportDirectory();
  const fileName = `${sanitizeFileName(draft.rootTitle)}-mindmap-${Date.now()}.pdf`;
  const destinationUri = `${directory}${fileName}`;

  try {
    const result = await printToFileAsync({
      html,
      width: 1123,
      height: 794
    });

    await FileSystem.copyAsync({
      from: result.uri,
      to: destinationUri
    });
    await saveExportRecord({
      recordId: draft.recordId,
      type: 'pdf',
      fileUri: destinationUri
    });

    const shared = await shareIfAvailable(destinationUri, 'application/pdf');

    await logInfo('mindmap.export.pdf.success', 'Finished PDF export for mindmap', {
      recordId: draft.recordId,
      uri: destinationUri,
      shared
    });

    return {
      format: 'pdf',
      uri: destinationUri,
      shared
    };
  } catch (error) {
    await logError('mindmap.export.pdf.failure', 'Failed PDF export for mindmap', {
      recordId: draft.recordId,
      error: error instanceof Error ? error.message : 'unknown pdf export failure'
    });
    throw error;
  }
}

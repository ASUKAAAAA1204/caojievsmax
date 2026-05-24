import type { MindmapDraft } from '@/features/mindmap/types';
import { getMindmapTemplate } from '@/features/mindmap/templates';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderGroup(group: MindmapDraft['groups'][number], accent: string, background: string, border: string): string {
  const items = group.items
    .map(
      (item) => `
        <article class="item-card">
          <h3>${escapeHtml(item.text)}</h3>
          <p class="pinyin">${escapeHtml(item.pinyin || '-')}</p>
          <p class="note">${escapeHtml(item.note)}</p>
        </article>
      `
    )
    .join('');

  return `
    <section class="group-card">
      <header class="group-header" style="color:${accent};border-color:${border};">
        <h2>${escapeHtml(group.title)}</h2>
      </header>
      <div class="group-items" style="background:${background};border-color:${border};">
        ${items}
      </div>
    </section>
  `;
}

export function buildMindmapHtmlDocument(draft: MindmapDraft): string {
  const template = getMindmapTemplate(draft.templateId);
  const groups = draft.groups
    .map((group) => renderGroup(group, template.accent, template.background, template.groupBorder))
    .join('');

  return `
    <!DOCTYPE html>
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${escapeHtml(draft.rootTitle)} - Mindmap</title>
        <style>
          * { box-sizing: border-box; }
          body {
            margin: 0;
            padding: 32px;
            background: ${template.background};
            color: #24313f;
            font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
          }
          .page {
            max-width: 1100px;
            margin: 0 auto;
            display: flex;
            flex-direction: column;
            gap: 20px;
          }
          .root-card {
            border: 2px solid ${template.accent};
            background: ${template.rootFill};
            border-radius: 24px;
            padding: 24px;
          }
          .root-card h1 {
            margin: 0;
            font-size: 34px;
          }
          .root-card .subtitle {
            margin-top: 8px;
            color: #5e6a77;
            font-size: 16px;
          }
          .root-card .hint {
            margin-top: 12px;
            line-height: 1.7;
          }
          .groups {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 16px;
          }
          .group-card {
            display: flex;
            flex-direction: column;
            gap: 8px;
          }
          .group-header {
            border-bottom: 2px solid;
            padding: 0 4px 8px;
          }
          .group-header h2 {
            margin: 0;
            font-size: 20px;
          }
          .group-items {
            border: 1px solid;
            border-radius: 18px;
            padding: 14px;
            display: flex;
            flex-direction: column;
            gap: 10px;
          }
          .item-card {
            background: #fffdfa;
            border: 1px solid ${template.groupBorder};
            border-radius: 14px;
            padding: 12px;
          }
          .item-card h3 {
            margin: 0;
            font-size: 16px;
          }
          .item-card .pinyin {
            margin: 6px 0 0;
            color: #5e6a77;
            font-size: 13px;
          }
          .item-card .note {
            margin: 8px 0 0;
            line-height: 1.6;
            font-size: 13px;
          }
        </style>
      </head>
      <body>
        <main class="page">
          <section class="root-card">
            <h1>${escapeHtml(draft.rootTitle)}</h1>
            <p class="subtitle">${escapeHtml(draft.rootSubtitle || '-')}</p>
            <p class="hint">${escapeHtml(draft.rootHint)}</p>
          </section>
          <section class="groups">${groups}</section>
        </main>
      </body>
    </html>
  `.trim();
}

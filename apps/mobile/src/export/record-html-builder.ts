import type { PhraseRecord } from '@/features/records/types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderGroup(group: PhraseRecord['groups'][number]): string {
  const items = group.items
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.text)}</td>
          <td>${escapeHtml(item.pinyin || '-')}</td>
          <td>${escapeHtml(item.note)}</td>
        </tr>
      `
    )
    .join('');

  return `
    <section class="group">
      <h2>${escapeHtml(group.title)}</h2>
      <table>
        <thead>
          <tr>
            <th>词条</th>
            <th>拼音</th>
            <th>备注</th>
          </tr>
        </thead>
        <tbody>${items}</tbody>
      </table>
    </section>
  `;
}

export function buildRecordHtmlDocument(record: PhraseRecord): string {
  const sections = record.groups.map(renderGroup).join('');

  return `
    <!DOCTYPE html>
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${escapeHtml(record.center.chinese)} - wxwordtool</title>
        <style>
          :root {
            color-scheme: light;
            --paper: #fffdf8;
            --ink: #24313f;
            --muted: #5e6a77;
            --line: #d9cab3;
            --accent: #d18b47;
            --accent-soft: #f1dfc8;
          }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            padding: 32px;
            background: #f6efe4;
            color: var(--ink);
            font-family: "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif;
          }
          .page {
            max-width: 960px;
            margin: 0 auto;
            background: var(--paper);
            border-radius: 24px;
            padding: 32px;
          }
          h1, h2, p { margin: 0; }
          .hero {
            display: flex;
            flex-direction: column;
            gap: 10px;
            padding-bottom: 24px;
            border-bottom: 1px solid var(--line);
          }
          .title {
            font-size: 34px;
            font-weight: 700;
          }
          .subtitle {
            font-size: 16px;
            color: var(--muted);
          }
          .meta {
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
            color: var(--muted);
            font-size: 13px;
          }
          .hint {
            margin-top: 8px;
            padding: 14px 16px;
            border-radius: 16px;
            background: var(--accent-soft);
            line-height: 1.7;
          }
          .groups {
            display: flex;
            flex-direction: column;
            gap: 18px;
            margin-top: 24px;
          }
          .group {
            border: 1px solid var(--line);
            border-radius: 18px;
            overflow: hidden;
          }
          .group h2 {
            padding: 16px 18px;
            background: #fff6ea;
            color: var(--accent);
            font-size: 18px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
          }
          th, td {
            text-align: left;
            padding: 12px 16px;
            border-top: 1px solid var(--line);
            vertical-align: top;
          }
          th {
            background: #fffdfa;
            font-size: 13px;
            color: var(--muted);
          }
          td {
            font-size: 14px;
            line-height: 1.7;
          }
        </style>
      </head>
      <body>
        <main class="page">
          <header class="hero">
            <h1 class="title">${escapeHtml(record.center.chinese)}</h1>
            <p class="subtitle">${escapeHtml(record.center.pinyin || '-')}</p>
            <div class="meta">
              <span>主题：${escapeHtml(record.meta.matchedTheme || '未标记')}</span>
              <span>来源：${escapeHtml(record.meta.sourceMode)}</span>
              <span>更新时间：${escapeHtml(record.updatedAt)}</span>
            </div>
            <p class="hint">${escapeHtml(record.center.hint)}</p>
          </header>
          <section class="groups">${sections}</section>
        </main>
      </body>
    </html>
  `.trim();
}

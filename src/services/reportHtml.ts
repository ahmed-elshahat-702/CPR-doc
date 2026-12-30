import type { ReportViewRow, ReportViewModel } from '../ui/reportCopy';
import { strings } from '../ui/strings.ar';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}

function renderRows(rows: readonly ReportViewRow[], ltrValue = false): string {
  return rows
    .map(
      (row) =>
        `<div class="row"><span class="label">${escapeHtml(row.label)}</span><span class="value${ltrValue ? ' ltr' : ''}">${escapeHtml(row.value)}</span></div>`
    )
    .join('');
}

export function buildReportHtml(report: ReportViewModel): string {
  const title = escapeHtml(strings.report.title);
  const timelineRows =
    report.timeline.length === 0
      ? `<tr><td colspan="2" class="empty">${escapeHtml(strings.report.timelineEmpty)}</td></tr>`
      : report.timeline
          .map(
            (item) =>
              `<tr><td class="event">${escapeHtml(item.label)}</td><td class="time">${escapeHtml(item.timeText)}</td></tr>`
          )
          .join('');
  const clockWarning = report.clockBackwards
    ? `<div class="warning">${escapeHtml(strings.report.clockBackwards)}</div>`
    : '';

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  @page { margin: 16mm 12mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    color: #0E1A24;
    font-family: 'IBM Plex Sans Arabic', 'Noto Naskh Arabic', 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif;
    font-size: 12pt;
    line-height: 1.5;
  }
  h1 { margin: 0 0 4px; font-size: 22pt; }
  h2 { margin: 20px 0 8px; font-size: 14pt; color: #182836; }
  .meta { color: #4A5B6A; font-size: 10pt; }
  .card { border: 1px solid #D5DEE7; border-radius: 10px; padding: 10px 14px; margin-top: 8px; }
  .row { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; }
  .row + .row { border-top: 1px solid #E9EEF3; }
  .label { color: #4A5B6A; }
  .value { font-weight: 700; }
  .ltr { direction: ltr; unicode-bidi: embed; white-space: nowrap; font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { padding: 7px 8px; border-bottom: 1px solid #E9EEF3; text-align: right; vertical-align: top; }
  th { background: #E9EEF3; font-size: 10pt; color: #182836; }
  td.event { word-break: break-word; }
  td.time {
    width: 88px;
    direction: ltr;
    unicode-bidi: embed;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    text-align: left;
  }
  td.empty { color: #4A5B6A; text-align: center; }
  .warning {
    margin-top: 12px;
    border: 1px solid #B8860B;
    background: #FFF4D6;
    color: #17120A;
    border-radius: 10px;
    padding: 10px 12px;
    font-weight: 700;
  }
  .footer { margin-top: 18px; color: #4A5B6A; font-size: 9pt; text-align: center; }
</style>
</head>
<body>
  <h1>${title}</h1>
  <div class="meta">${escapeHtml(report.startedAtText)}</div>
  <div class="card">
    <div class="row"><span class="label">${escapeHtml(strings.report.duration)}</span><span class="value ltr">${escapeHtml(report.durationText)}</span></div>
    <div class="row"><span class="label">${escapeHtml(strings.report.outcome)}</span><span class="value">${escapeHtml(report.outcomeText)}</span></div>
  </div>
  <h2>${escapeHtml(strings.report.countsTitle)}</h2>
  <div class="card">${renderRows(report.counts, true)}</div>
  <h2>${escapeHtml(strings.report.timelineTitle)}</h2>
  <table>
    <thead><tr><th>${escapeHtml(strings.report.eventColumn)}</th><th>${escapeHtml(strings.report.timeColumn)}</th></tr></thead>
    <tbody>${timelineRows}</tbody>
  </table>
  <h2>${escapeHtml(strings.report.infoTitle)}</h2>
  <div class="card">${renderRows(report.meta, true)}</div>
  ${clockWarning}
  <div class="footer">${escapeHtml(strings.report.footer)}</div>
</body>
</html>`;
}

import type { ReportViewModel } from '../ui/reportCopy';
import { strings } from '../ui/strings.ar';
import { buildReportHtml, escapeHtml } from './reportHtml';

function sampleReport(overrides: Partial<ReportViewModel> = {}): ReportViewModel {
  return {
    startedAtText: '30/12/2026 09:05',
    durationText: '09:30',
    outcomeText: 'ROSC',
    counts: [
      { label: 'Shock', value: '3' },
      { label: 'Adrenaline', value: '1' },
    ],
    meta: [
      { label: 'البروتوكول', value: 'AHA 2025' },
      { label: 'إصدار التطبيق', value: '1.0.0' },
    ],
    timeline: [
      { id: 'start', timeText: '00:00', label: 'بدء CPR' },
      { id: 'shock-1', timeText: '01:00', label: 'Shock 200 J' },
    ],
    clockBackwards: false,
    ...overrides,
  };
}

describe('report HTML', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml(`<script>alert("x" & 'y')</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;'
    );
  });

  it('renders an offline Arabic RTL document with summary, counts, timeline and versions', () => {
    const html = buildReportHtml(sampleReport());

    expect(html).toContain('lang="ar"');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('<meta charset="utf-8" />');
    expect(html).toContain(strings.report.title);
    expect(html).toContain('30/12/2026 09:05');
    expect(html).toContain('09:30');
    expect(html).toContain('ROSC');
    expect(html).toContain('Shock 200 J');
    expect(html).toContain('AHA 2025');
    expect(html).toContain('1.0.0');
    expect(html).toContain(strings.report.infoTitle);
    expect(html).toContain(strings.report.countsTitle);
    expect(html).toContain(strings.report.timelineTitle);
    expect(html).not.toContain('http');
  });

  it('escapes dynamic values and never injects raw markup', () => {
    const html = buildReportHtml(
      sampleReport({
        outcomeText: '<b>ROSC</b>',
        timeline: [
          {
            id: 'x',
            timeText: '00:01',
            label: '<img src=x onerror="boom">',
          },
        ],
      })
    );

    expect(html).not.toContain('<b>ROSC</b>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;b&gt;ROSC&lt;/b&gt;');
    expect(html).toContain('&lt;img src=x onerror=&quot;boom&quot;&gt;');
  });

  it('shows the empty timeline message and warning only when needed', () => {
    const empty = buildReportHtml(
      sampleReport({ timeline: [], clockBackwards: false })
    );
    expect(empty).toContain(strings.report.timelineEmpty);
    expect(empty).not.toContain(strings.report.clockBackwards);

    const warned = buildReportHtml(
      sampleReport({ timeline: [], clockBackwards: true })
    );
    expect(warned).toContain(strings.report.clockBackwards);
  });
});

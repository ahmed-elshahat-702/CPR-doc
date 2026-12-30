import { printToFileAsync } from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import type { ReportViewModel } from '../ui/reportCopy';
import { strings } from '../ui/strings.ar';
import { buildReportHtml } from './reportHtml';

/** Creates a local PDF from the report HTML and opens the system share sheet. */
export async function exportReportToPdf(report: ReportViewModel): Promise<void> {
  if (!(await isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }

  const html = buildReportHtml(report);
  const { uri } = await printToFileAsync({ html });

  await shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: strings.report.exportDialogTitle,
  });
}

import { printToFileAsync } from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import type { ReportViewModel } from '../ui/reportCopy';
import { strings } from '../ui/strings.ar';
import { buildReportHtml } from './reportHtml';
import { exportReportToPdf } from './reportPdf';

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));
jest.mock('./reportHtml', () => ({
  buildReportHtml: jest.fn(() => '<html>report</html>'),
}));

const printMock = printToFileAsync as jest.MockedFunction<typeof printToFileAsync>;
const availableMock = isAvailableAsync as jest.MockedFunction<typeof isAvailableAsync>;
const shareMock = shareAsync as jest.MockedFunction<typeof shareAsync>;
const buildHtmlMock = buildReportHtml as jest.MockedFunction<typeof buildReportHtml>;

const report = {} as ReportViewModel;

describe('exportReportToPdf', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    availableMock.mockResolvedValue(true);
    printMock.mockResolvedValue({
      uri: 'file:///cache/report.pdf',
      numberOfPages: 1,
    });
    shareMock.mockResolvedValue(undefined);
  });

  it('prints the report HTML to a file and opens the share sheet as PDF', async () => {
    await exportReportToPdf(report);

    expect(buildHtmlMock).toHaveBeenCalledWith(report);
    expect(printMock).toHaveBeenCalledWith({ html: '<html>report</html>' });
    expect(shareMock).toHaveBeenCalledWith('file:///cache/report.pdf', {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: strings.report.exportDialogTitle,
    });
  });

  it('fails before printing when sharing is unavailable', async () => {
    availableMock.mockResolvedValue(false);

    await expect(exportReportToPdf(report)).rejects.toThrow('Sharing is not available');
    expect(printMock).not.toHaveBeenCalled();
    expect(shareMock).not.toHaveBeenCalled();
  });

  it('propagates sharing errors', async () => {
    shareMock.mockRejectedValue(new Error('share cancelled'));

    await expect(exportReportToPdf(report)).rejects.toThrow('share cancelled');
  });
});

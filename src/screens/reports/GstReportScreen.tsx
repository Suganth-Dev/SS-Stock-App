import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { reportService, type GstReport } from '../../services/reportService';
import { reportExportService } from '../../services/reportExportService';
import { pdfReportService } from '../../services/pdfReportService';
import { exportService } from '../../services/exportService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { resolveDateRange, type DateRange, type DateRangePreset } from '../../utils/dateRanges';
import { colors, spacing, typography } from '../../theme';

function formatCurrency(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function GstReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('month', 4));
  const [report, setReport] = useState<GstReport | null>(null);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setFinancialYearStartMonth(company.financialYearStartMonth);
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getGstReport(companyId, range).then(setReport);
  }, [companyId, range]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleRangeChange = (nextPreset: DateRangePreset, nextRange: DateRange) => {
    setPreset(nextPreset);
    setRange(nextRange);
  };

  return (
    <Screen>
      <DateRangePicker preset={preset} range={range} financialYearStartMonth={financialYearStartMonth} onChange={handleRangeChange} />

      {report ? (
        <>
          <ExportBar
            excel={{
              onDownload: () =>
                exportService.downloadExcel(reportExportService.buildGstWorkbook(report, range, companyName), `${companyName}_GST_Report`),
              onShare: () =>
                exportService.shareExcel(reportExportService.buildGstWorkbook(report, range, companyName), `${companyName}_GST_Report`),
            }}
            pdf={{
              onDownload: () =>
                exportService.downloadPdf(
                  pdfReportService.buildGstReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_GST_Report`,
                ),
              onShare: () =>
                exportService.sharePdf(
                  pdfReportService.buildGstReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_GST_Report`,
                ),
            }}
            csv={{
              onDownload: () =>
                exportService.downloadCsv(reportExportService.buildGstWorkbook(report, range, companyName), `${companyName}_GST_Report`),
              onShare: () =>
                exportService.shareCsv(reportExportService.buildGstWorkbook(report, range, companyName), `${companyName}_GST_Report`),
            }}
          />

          <Card style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>GST Collected (Sales)</Text>
              <Text style={[styles.rowValue, { color: colors.success }]}>{formatCurrency(report.totalCollected)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>GST Paid (Purchases)</Text>
              <Text style={[styles.rowValue, { color: colors.danger }]}>{formatCurrency(report.totalPaid)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <Text style={styles.totalLabel}>Net Payable</Text>
              <Text style={styles.totalValue}>{formatCurrency(report.netPayable)}</Text>
            </View>
          </Card>

          <Card style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Sales in period</Text>
              <Text style={styles.rowValue}>{report.salesCount}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Purchases in period</Text>
              <Text style={styles.rowValue}>{report.purchasesCount}</Text>
            </View>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  totalLabel: { ...typography.body, color: colors.textSecondary },
  totalValue: { ...typography.cardValue, color: colors.primary },
});

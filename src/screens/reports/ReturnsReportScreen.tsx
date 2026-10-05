import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { reportService, type ReturnRow, type ReturnsReport } from '../../services/reportService';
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

export function ReturnsReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('month', 4));
  const [report, setReport] = useState<ReturnsReport | null>(null);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setFinancialYearStartMonth(company.financialYearStartMonth);
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getReturnsReport(companyId, range).then(setReport);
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
                exportService.downloadExcel(reportExportService.buildReturnsWorkbook(report, range, companyName), `${companyName}_Returns_Report`),
              onShare: () =>
                exportService.shareExcel(reportExportService.buildReturnsWorkbook(report, range, companyName), `${companyName}_Returns_Report`),
            }}
            pdf={{
              onDownload: () =>
                exportService.downloadPdf(
                  pdfReportService.buildReturnsReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Returns_Report`,
                ),
              onShare: () =>
                exportService.sharePdf(
                  pdfReportService.buildReturnsReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Returns_Report`,
                ),
            }}
            csv={{
              onDownload: () =>
                exportService.downloadCsv(reportExportService.buildReturnsWorkbook(report, range, companyName), `${companyName}_Returns_Report`, 'Sales Returns'),
              onShare: () =>
                exportService.shareCsv(reportExportService.buildReturnsWorkbook(report, range, companyName), `${companyName}_Returns_Report`, 'Sales Returns'),
            }}
          />

          <View style={styles.summaryRow}>
            <Card style={styles.summaryCard}>
              <Text style={styles.totalLabel}>Sales Returns</Text>
              <Text style={styles.totalValue}>{formatCurrency(report.totalSalesReturnValue)}</Text>
            </Card>
            <Card style={styles.summaryCard}>
              <Text style={styles.totalLabel}>Purchase Returns</Text>
              <Text style={styles.totalValue}>{formatCurrency(report.totalPurchaseReturnValue)}</Text>
            </Card>
          </View>

          <ReturnsList title="Sales Returns" rows={report.salesReturns} />
          <ReturnsList title="Purchase Returns" rows={report.purchaseReturns} />
        </>
      ) : null}
    </Screen>
  );
}

function ReturnsList({ title, rows }: { title: string; rows: ReturnRow[] }) {
  return (
    <Card style={styles.card}>
      <Text style={typography.h3}>{title}</Text>
      <View style={styles.spacer} />
      {rows.length === 0 ? (
        <Text style={styles.empty}>No {title.toLowerCase()} in this period.</Text>
      ) : (
        rows.map((row) => (
          <View key={row.id} style={styles.tableRow}>
            <View style={styles.tableText}>
              <Text style={typography.body}>{row.itemName}</Text>
              <Text style={styles.tableSubtitle}>
                Qty {row.quantity} · {row.date.toLocaleDateString()}
                {row.reason ? ` · ${row.reason}` : ''}
              </Text>
            </View>
            <Text style={styles.tableValue}>{formatCurrency(row.value)}</Text>
          </View>
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  spacer: { height: spacing.sm },
  summaryRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  summaryCard: { flex: 1 },
  totalLabel: { ...typography.body, color: colors.textSecondary },
  totalValue: { ...typography.cardValue, color: colors.primary, marginTop: spacing.xs },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tableText: { flex: 1 },
  tableSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  tableValue: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
});

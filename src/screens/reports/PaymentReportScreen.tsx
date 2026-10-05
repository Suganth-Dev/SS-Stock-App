import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { reportService, type PaymentReport } from '../../services/reportService';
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

export function PaymentReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('month', 4));
  const [report, setReport] = useState<PaymentReport | null>(null);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setFinancialYearStartMonth(company.financialYearStartMonth);
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getPaymentReport(companyId, range).then(setReport);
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
                exportService.downloadExcel(reportExportService.buildPaymentWorkbook(report, range, companyName), `${companyName}_Payment_Report`),
              onShare: () =>
                exportService.shareExcel(reportExportService.buildPaymentWorkbook(report, range, companyName), `${companyName}_Payment_Report`),
            }}
            pdf={{
              onDownload: () =>
                exportService.downloadPdf(
                  pdfReportService.buildPaymentReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Payment_Report`,
                ),
              onShare: () =>
                exportService.sharePdf(
                  pdfReportService.buildPaymentReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Payment_Report`,
                ),
            }}
            csv={{
              onDownload: () =>
                exportService.downloadCsv(reportExportService.buildPaymentWorkbook(report, range, companyName), `${companyName}_Payment_Report`, 'Transactions'),
              onShare: () =>
                exportService.shareCsv(reportExportService.buildPaymentWorkbook(report, range, companyName), `${companyName}_Payment_Report`, 'Transactions'),
            }}
          />

          <Card style={styles.card}>
            <View style={styles.statGrid}>
              <Stat label="Received" value={formatCurrency(report.totalReceived)} color={colors.success} />
              <Stat label="Paid" value={formatCurrency(report.totalPaid)} color={colors.danger} />
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={typography.h3}>By Method</Text>
            <View style={styles.spacer} />
            <Row label="Cash" value={formatCurrency(report.byMethod.cash)} />
            <Row label="Bank" value={formatCurrency(report.byMethod.bank)} />
            <Row label="UPI" value={formatCurrency(report.byMethod.upi)} />
            <Row label="Other" value={formatCurrency(report.byMethod.other)} />
          </Card>

          <Card style={styles.card}>
            <Text style={typography.h3}>Transactions</Text>
            <View style={styles.spacer} />
            {report.transactions.length === 0 ? (
              <Text style={styles.empty}>No payments in this period.</Text>
            ) : (
              report.transactions.map((row) => (
                <View key={row.id} style={styles.tableRow}>
                  <View style={styles.tableText}>
                    <Text style={typography.body}>{row.partyName}</Text>
                    <Text style={styles.tableSubtitle}>
                      {row.method.charAt(0).toUpperCase() + row.method.slice(1)} · {row.date.toLocaleDateString()}
                    </Text>
                  </View>
                  <Text style={[styles.tableValue, { color: row.direction === 'in' ? colors.success : colors.danger }]}>
                    {row.direction === 'in' ? '+' : '-'}
                    {formatCurrency(row.amount)}
                  </Text>
                </View>
              ))
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, color ? { color } : null]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  spacer: { height: spacing.sm },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { width: '45%' },
  statValue: { ...typography.cardValue, color: colors.textPrimary },
  statLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.body, fontWeight: '600', color: colors.textPrimary },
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
  tableValue: { ...typography.body, fontWeight: '700' },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
});

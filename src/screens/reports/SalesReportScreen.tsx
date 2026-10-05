import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { Select } from '../../components/Select';
import { reportService, type SalesReport } from '../../services/reportService';
import { reportExportService } from '../../services/reportExportService';
import { pdfReportService } from '../../services/pdfReportService';
import { exportService } from '../../services/exportService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { resolveDateRange, type DateRange, type DateRangePreset } from '../../utils/dateRanges';
import { colors, radius, spacing, typography } from '../../theme';
import { paymentMethods, type PaymentMethod } from '../../db/schema';

type ViewMode = 'invoice' | 'item' | 'party';
type MethodFilter = PaymentMethod | 'all';

const METHOD_OPTIONS: { label: string; value: MethodFilter }[] = [
  { label: 'All Methods', value: 'all' },
  ...paymentMethods.map((method) => ({ label: method.charAt(0).toUpperCase() + method.slice(1), value: method })),
];

function formatCurrency(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function SalesReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('month', 4));
  const [report, setReport] = useState<SalesReport | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('invoice');
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all');

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setFinancialYearStartMonth(company.financialYearStartMonth);
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getSalesReport(companyId, range, methodFilter).then(setReport);
  }, [companyId, range, methodFilter]);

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

      <Select label="Payment Method" value={methodFilter} options={METHOD_OPTIONS} onChange={setMethodFilter} />

      {report ? (
        <>
          <ExportBar
            excel={{
              onDownload: () =>
                exportService.downloadExcel(reportExportService.buildSalesWorkbook(report, range, companyName), `${companyName}_Sales_Report`),
              onShare: () =>
                exportService.shareExcel(reportExportService.buildSalesWorkbook(report, range, companyName), `${companyName}_Sales_Report`),
            }}
            pdf={{
              onDownload: () =>
                exportService.downloadPdf(
                  pdfReportService.buildSalesReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Sales_Report`,
                ),
              onShare: () =>
                exportService.sharePdf(
                  pdfReportService.buildSalesReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Sales_Report`,
                ),
            }}
            csv={{
              onDownload: () =>
                exportService.downloadCsv(reportExportService.buildSalesWorkbook(report, range, companyName), `${companyName}_Sales_Report`, 'Sales'),
              onShare: () =>
                exportService.shareCsv(reportExportService.buildSalesWorkbook(report, range, companyName), `${companyName}_Sales_Report`, 'Sales'),
            }}
          />

          <Card style={styles.card}>
            <View style={styles.statGrid}>
              <Stat label="Total Sales" value={formatCurrency(report.summary.totalSales)} color={colors.success} />
              <Stat label="Received" value={formatCurrency(report.summary.totalReceived)} />
              <Stat label="Due" value={formatCurrency(report.summary.totalDue)} color={colors.danger} />
              <Stat label="Bills" value={String(report.summary.billCount)} />
              <Stat label="Items Sold" value={String(report.summary.itemCount)} />
            </View>
          </Card>

          {report.summary.paymentModeBreakdown.length > 0 ? (
            <Card style={styles.card}>
              <Text style={typography.h3}>By Payment Method</Text>
              <View style={styles.spacer} />
              {report.summary.paymentModeBreakdown.map((row) => (
                <View key={row.method} style={styles.row}>
                  <Text style={styles.rowLabel}>{row.method.charAt(0).toUpperCase() + row.method.slice(1)}</Text>
                  <Text style={styles.rowValue}>{formatCurrency(row.total)}</Text>
                </View>
              ))}
            </Card>
          ) : null}

          <View style={styles.toggleRow}>
            <ToggleChip label="By Invoice" active={viewMode === 'invoice'} onPress={() => setViewMode('invoice')} />
            <ToggleChip label="By Item" active={viewMode === 'item'} onPress={() => setViewMode('item')} />
            <ToggleChip label="By Customer" active={viewMode === 'party'} onPress={() => setViewMode('party')} />
          </View>

          <Card style={styles.card}>
            {viewMode === 'invoice' &&
              (report.byInvoice.length === 0 ? (
                <Text style={styles.empty}>No sales in this period.</Text>
              ) : (
                report.byInvoice.map((row) => (
                  <View key={row.id} style={styles.tableRow}>
                    <View style={styles.tableText}>
                      <Text style={typography.body}>{row.invoiceNumber}</Text>
                      <Text style={styles.tableSubtitle}>
                        {row.partyName} · {row.date.toLocaleDateString()}
                      </Text>
                    </View>
                    <Text style={styles.tableValue}>{formatCurrency(row.total)}</Text>
                  </View>
                ))
              ))}
            {viewMode === 'item' &&
              (report.byItem.length === 0 ? (
                <Text style={styles.empty}>No items sold in this period.</Text>
              ) : (
                report.byItem.map((row) => (
                  <View key={row.itemId} style={styles.tableRow}>
                    <View style={styles.tableText}>
                      <Text style={typography.body}>{row.itemName}</Text>
                      <Text style={styles.tableSubtitle}>Qty {row.quantity}</Text>
                    </View>
                    <Text style={styles.tableValue}>{formatCurrency(row.total)}</Text>
                  </View>
                ))
              ))}
            {viewMode === 'party' &&
              (report.byParty.length === 0 ? (
                <Text style={styles.empty}>No customers in this period.</Text>
              ) : (
                report.byParty.map((row) => (
                  <View key={row.partyId ?? 'walkin'} style={styles.tableRow}>
                    <View style={styles.tableText}>
                      <Text style={typography.body}>{row.partyName}</Text>
                      <Text style={styles.tableSubtitle}>{row.count} bill(s)</Text>
                    </View>
                    <Text style={styles.tableValue}>{formatCurrency(row.total)}</Text>
                  </View>
                ))
              ))}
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

function ToggleChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.toggleChip, active && styles.toggleChipActive]} onPress={onPress}>
      <Text style={[styles.toggleChipText, active && styles.toggleChipTextActive]}>{label}</Text>
    </Pressable>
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
  toggleRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  toggleChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  toggleChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  toggleChipText: { ...typography.label, color: colors.textPrimary },
  toggleChipTextActive: { color: '#fff' },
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
  hint: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginVertical: spacing.lg },
});

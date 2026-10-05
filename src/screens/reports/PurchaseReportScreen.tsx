import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { Select } from '../../components/Select';
import { reportService, type PurchaseReport } from '../../services/reportService';
import { reportExportService } from '../../services/reportExportService';
import { pdfReportService } from '../../services/pdfReportService';
import { exportService } from '../../services/exportService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { resolveDateRange, type DateRange, type DateRangePreset } from '../../utils/dateRanges';
import { colors, radius, spacing, typography } from '../../theme';
import { paymentMethods, type PaymentMethod } from '../../db/schema';

type ViewMode = 'purchase' | 'item' | 'party';
type MethodFilter = PaymentMethod | 'all';

const METHOD_OPTIONS: { label: string; value: MethodFilter }[] = [
  { label: 'All Methods', value: 'all' },
  ...paymentMethods.map((method) => ({ label: method.charAt(0).toUpperCase() + method.slice(1), value: method })),
];

function formatCurrency(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function PurchaseReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('month', 4));
  const [report, setReport] = useState<PurchaseReport | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('purchase');
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('all');

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setFinancialYearStartMonth(company.financialYearStartMonth);
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getPurchaseReport(companyId, range, methodFilter).then(setReport);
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
                exportService.downloadExcel(
                  reportExportService.buildPurchaseWorkbook(report, range, companyName),
                  `${companyName}_Purchase_Report`,
                ),
              onShare: () =>
                exportService.shareExcel(reportExportService.buildPurchaseWorkbook(report, range, companyName), `${companyName}_Purchase_Report`),
            }}
            pdf={{
              onDownload: () =>
                exportService.downloadPdf(
                  pdfReportService.buildPurchaseReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Purchase_Report`,
                ),
              onShare: () =>
                exportService.sharePdf(
                  pdfReportService.buildPurchaseReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Purchase_Report`,
                ),
            }}
            csv={{
              onDownload: () =>
                exportService.downloadCsv(
                  reportExportService.buildPurchaseWorkbook(report, range, companyName),
                  `${companyName}_Purchase_Report`,
                  'Purchases',
                ),
              onShare: () =>
                exportService.shareCsv(
                  reportExportService.buildPurchaseWorkbook(report, range, companyName),
                  `${companyName}_Purchase_Report`,
                  'Purchases',
                ),
            }}
          />

          <Card style={styles.card}>
            <View style={styles.statGrid}>
              <Stat label="Total Purchases" value={formatCurrency(report.summary.totalPurchases)} />
              <Stat label="Paid" value={formatCurrency(report.summary.totalPaid)} color={colors.success} />
              <Stat label="Due" value={formatCurrency(report.summary.totalDue)} color={colors.danger} />
              <Stat label="Bills" value={String(report.summary.billCount)} />
              <Stat label="Items Bought" value={String(report.summary.itemCount)} />
            </View>
          </Card>

          <View style={styles.toggleRow}>
            <ToggleChip label="By Purchase" active={viewMode === 'purchase'} onPress={() => setViewMode('purchase')} />
            <ToggleChip label="By Item" active={viewMode === 'item'} onPress={() => setViewMode('item')} />
            <ToggleChip label="By Supplier" active={viewMode === 'party'} onPress={() => setViewMode('party')} />
          </View>

          <Card style={styles.card}>
            {viewMode === 'purchase' &&
              (report.byPurchase.length === 0 ? (
                <Text style={styles.empty}>No purchases in this period.</Text>
              ) : (
                report.byPurchase.map((row) => (
                  <View key={row.id} style={styles.tableRow}>
                    <View style={styles.tableText}>
                      <Text style={typography.body}>{row.purchaseNumber}</Text>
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
                <Text style={styles.empty}>No items purchased in this period.</Text>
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
                <Text style={styles.empty}>No suppliers in this period.</Text>
              ) : (
                report.byParty.map((row) => (
                  <View key={row.partyId ?? 'none'} style={styles.tableRow}>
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
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { width: '45%' },
  statValue: { ...typography.cardValue, color: colors.textPrimary },
  statLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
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

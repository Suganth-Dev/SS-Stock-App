import React, { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { reportService, type StockReport } from '../../services/reportService';
import { reportExportService } from '../../services/reportExportService';
import { pdfReportService } from '../../services/pdfReportService';
import { exportService } from '../../services/exportService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { MOVEMENT_TYPE_LABELS } from '../../utils/stockMovementLabels';
import { resolveDateRange, type DateRange, type DateRangePreset } from '../../utils/dateRanges';
import { colors, radius, spacing, typography } from '../../theme';

type ViewMode = 'valuation' | 'movement';

function formatCurrency(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function StockReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('month', 4));
  const [report, setReport] = useState<StockReport | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('valuation');
  const [lowStockBusy, setLowStockBusy] = useState(false);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setFinancialYearStartMonth(company.financialYearStartMonth);
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getStockReport(companyId, range).then(setReport);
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

  const handleLowStockPdf = async () => {
    if (lowStockBusy) return;
    setLowStockBusy(true);
    try {
      const lowStockReport = await reportService.getLowStockReport(companyId);
      const html = pdfReportService.buildLowStockReportPdf(lowStockReport, companyName, companyLogoUri);
      await exportService.sharePdf(html, `${companyName}_Low_Stock_Report`);
    } catch (e) {
      Alert.alert('Something went wrong', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setLowStockBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.toggleRow}>
        <ToggleChip label="Valuation" active={viewMode === 'valuation'} onPress={() => setViewMode('valuation')} />
        <ToggleChip label="Stock Movement" active={viewMode === 'movement'} onPress={() => setViewMode('movement')} />
      </View>

      {viewMode === 'movement' ? (
        <DateRangePicker preset={preset} range={range} financialYearStartMonth={financialYearStartMonth} onChange={handleRangeChange} />
      ) : null}

      {report ? (
        <ExportBar
          excel={{
            onDownload: () =>
              exportService.downloadExcel(reportExportService.buildStockWorkbook(report, range, companyName), `${companyName}_Stock_Report`),
            onShare: () =>
              exportService.shareExcel(reportExportService.buildStockWorkbook(report, range, companyName), `${companyName}_Stock_Report`),
          }}
          pdf={{
            onDownload: () =>
              exportService.downloadPdf(
                pdfReportService.buildStockReportPdf(report, range, companyName, companyLogoUri),
                `${companyName}_Stock_Report`,
              ),
            onShare: () =>
              exportService.sharePdf(
                pdfReportService.buildStockReportPdf(report, range, companyName, companyLogoUri),
                `${companyName}_Stock_Report`,
              ),
          }}
          csv={{
            onDownload: () =>
              exportService.downloadCsv(
                reportExportService.buildStockWorkbook(report, range, companyName),
                `${companyName}_Stock_Report`,
                viewMode === 'movement' ? 'Movements' : 'Valuation',
              ),
            onShare: () =>
              exportService.shareCsv(
                reportExportService.buildStockWorkbook(report, range, companyName),
                `${companyName}_Stock_Report`,
                viewMode === 'movement' ? 'Movements' : 'Valuation',
              ),
          }}
        />
      ) : null}

      <Button
        label={lowStockBusy ? 'Preparing…' : 'Share Low Stock PDF'}
        variant="ghost"
        onPress={handleLowStockPdf}
        loading={lowStockBusy}
        style={styles.lowStockButton}
      />

      {report ? (
        viewMode === 'valuation' ? (
          <>
            <Card style={styles.card}>
              <View style={styles.statGrid}>
                <Stat label="Total Quantity" value={String(report.overview.totalQuantity)} />
                <Stat label="Value (Cost)" value={formatCurrency(report.overview.totalValueAtPurchasePrice)} />
                <Stat label="Value (Sale)" value={formatCurrency(report.overview.totalValueAtSellingPrice)} />
                <Stat label="Low Stock" value={String(report.overview.lowStockCount)} color={colors.warning} />
                <Stat label="Out of Stock" value={String(report.overview.outOfStockCount)} color={colors.danger} />
              </View>
            </Card>
            <Card style={styles.card}>
              {report.valuation.length === 0 ? (
                <Text style={styles.empty}>No items yet.</Text>
              ) : (
                report.valuation.map((row) => (
                  <View key={row.itemId} style={styles.tableRow}>
                    <View style={styles.tableText}>
                      <Text style={typography.body}>{row.itemName}</Text>
                      <Text style={styles.tableSubtitle}>Qty {row.quantity}</Text>
                    </View>
                    <View style={styles.tableValues}>
                      <Text style={styles.tableValue}>{formatCurrency(row.costValue)}</Text>
                      <Text style={styles.tableSubtitle}>Sale {formatCurrency(row.saleValue)}</Text>
                    </View>
                  </View>
                ))
              )}
            </Card>
          </>
        ) : (
          <>
            <Card style={styles.card}>
              <View style={styles.statGrid}>
                <Stat label="Stock In" value={String(report.totalIn)} color={colors.success} />
                <Stat label="Stock Out" value={String(report.totalOut)} color={colors.danger} />
              </View>
            </Card>
            <Card style={styles.card}>
              {report.movements.length === 0 ? (
                <Text style={styles.empty}>No stock activity in this period.</Text>
              ) : (
                report.movements.map((row) => (
                  <View key={row.id} style={styles.tableRow}>
                    <View style={styles.tableText}>
                      <Text style={typography.body}>{row.itemName}</Text>
                      <Text style={styles.tableSubtitle}>
                        {MOVEMENT_TYPE_LABELS[row.type]} · {row.date.toLocaleDateString()}
                      </Text>
                    </View>
                    <Text style={[styles.tableValue, { color: row.quantity >= 0 ? colors.success : colors.danger }]}>
                      {row.quantity >= 0 ? '+' : ''}
                      {row.quantity}
                    </Text>
                  </View>
                ))
              )}
            </Card>
          </>
        )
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
  lowStockButton: { marginBottom: spacing.lg },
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
  tableValues: { alignItems: 'flex-end' },
  tableValue: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
  hint: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginVertical: spacing.lg },
});

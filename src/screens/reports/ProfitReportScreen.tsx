import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { reportService, type ProfitReport } from '../../services/reportService';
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

export function ProfitReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('month', 4));
  const [report, setReport] = useState<ProfitReport | null>(null);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setFinancialYearStartMonth(company.financialYearStartMonth);
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getProfitReport(companyId, range).then(setReport);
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
                exportService.downloadExcel(reportExportService.buildProfitWorkbook(report, range, companyName), `${companyName}_Profit_Report`),
              onShare: () =>
                exportService.shareExcel(reportExportService.buildProfitWorkbook(report, range, companyName), `${companyName}_Profit_Report`),
            }}
            pdf={{
              onDownload: () =>
                exportService.downloadPdf(
                  pdfReportService.buildProfitReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Profit_Report`,
                ),
              onShare: () =>
                exportService.sharePdf(
                  pdfReportService.buildProfitReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Profit_Report`,
                ),
            }}
            csv={{
              onDownload: () =>
                exportService.downloadCsv(reportExportService.buildProfitWorkbook(report, range, companyName), `${companyName}_Profit_Report`, 'By Item'),
              onShare: () =>
                exportService.shareCsv(reportExportService.buildProfitWorkbook(report, range, companyName), `${companyName}_Profit_Report`, 'By Item'),
            }}
          />

          <Card style={styles.card}>
            <View style={styles.statGrid}>
              <Stat label="Sales" value={formatCurrency(report.summary.totalSales)} />
              <Stat label="Purchases" value={formatCurrency(report.summary.totalPurchases)} />
              <Stat label="Gross Profit" value={formatCurrency(report.summary.grossProfit)} color={colors.primary} />
              <Stat label="Margin" value={`${report.summary.marginPercent.toFixed(1)}%`} />
            </View>
          </Card>

          {report.monthly.length > 1 ? (
            <Card style={styles.card}>
              <Text style={typography.h3}>Monthly Breakdown</Text>
              <View style={styles.spacer} />
              {report.monthly.map((row) => (
                <View key={row.label} style={styles.tableRow}>
                  <Text style={typography.body}>{row.label}</Text>
                  <View style={styles.tableValues}>
                    <Text style={styles.tableValue}>{formatCurrency(row.profit)}</Text>
                    <Text style={styles.tableSubtitle}>
                      Sales {formatCurrency(row.sales)} · Purchases {formatCurrency(row.purchases)}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          ) : null}

          <Card style={styles.card}>
            <Text style={typography.h3}>Item-wise Profit</Text>
            <View style={styles.spacer} />
            {report.byItem.length === 0 ? (
              <Text style={styles.empty}>No sales in this period.</Text>
            ) : (
              report.byItem.map((row) => (
                <View key={row.itemId} style={styles.tableRow}>
                  <View style={styles.tableText}>
                    <Text style={typography.body}>{row.itemName}</Text>
                    <Text style={styles.tableSubtitle}>Qty {row.quantitySold}</Text>
                  </View>
                  <Text style={[styles.tableValue, { color: row.profit >= 0 ? colors.success : colors.danger }]}>
                    {formatCurrency(row.profit)}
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

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  spacer: { height: spacing.sm },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { width: '45%' },
  statValue: { ...typography.cardValue, color: colors.textPrimary },
  statLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tableText: { flex: 1 },
  tableValues: { alignItems: 'flex-end' },
  tableSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  tableValue: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
  hint: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginVertical: spacing.lg },
});

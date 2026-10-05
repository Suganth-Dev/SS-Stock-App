import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { StatusBadge } from '../../components/StatusBadge';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { reportService, type ChallanReport } from '../../services/reportService';
import { reportExportService } from '../../services/reportExportService';
import { pdfReportService } from '../../services/pdfReportService';
import { exportService } from '../../services/exportService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { resolveDateRange, type DateRange, type DateRangePreset } from '../../utils/dateRanges';
import { colors, spacing, typography } from '../../theme';

export function ChallanReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('month', 4));
  const [report, setReport] = useState<ChallanReport | null>(null);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setFinancialYearStartMonth(company.financialYearStartMonth);
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getChallanReport(companyId, range).then(setReport);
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
                exportService.downloadExcel(reportExportService.buildChallanWorkbook(report, range, companyName), `${companyName}_Challan_Report`),
              onShare: () =>
                exportService.shareExcel(reportExportService.buildChallanWorkbook(report, range, companyName), `${companyName}_Challan_Report`),
            }}
            pdf={{
              onDownload: () =>
                exportService.downloadPdf(
                  pdfReportService.buildChallanReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Challan_Report`,
                ),
              onShare: () =>
                exportService.sharePdf(
                  pdfReportService.buildChallanReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Challan_Report`,
                ),
            }}
            csv={{
              onDownload: () =>
                exportService.downloadCsv(reportExportService.buildChallanWorkbook(report, range, companyName), `${companyName}_Challan_Report`, 'Challans'),
              onShare: () =>
                exportService.shareCsv(reportExportService.buildChallanWorkbook(report, range, companyName), `${companyName}_Challan_Report`, 'Challans'),
            }}
          />

          <View style={styles.summaryRow}>
            <Card style={styles.summaryCard}>
              <Text style={styles.totalLabel}>Active</Text>
              <Text style={styles.totalValue}>{report.activeCount}</Text>
            </Card>
            <Card style={styles.summaryCard}>
              <Text style={styles.totalLabel}>Voided</Text>
              <Text style={styles.totalValue}>{report.voidCount}</Text>
            </Card>
          </View>

          <Card style={styles.card}>
            <Text style={typography.h3}>Delivery Challans</Text>
            <View style={styles.spacer} />
            {report.challans.length === 0 ? (
              <Text style={styles.empty}>No delivery challans in this period.</Text>
            ) : (
              report.challans.map((row) => (
                <View key={row.id} style={styles.tableRow}>
                  <View style={styles.tableText}>
                    <Text style={typography.body}>{row.challanNumber}</Text>
                    <Text style={styles.tableSubtitle}>
                      {row.partyName} · {row.date.toLocaleDateString()} · {row.itemCount} item{row.itemCount === 1 ? '' : 's'}, qty {row.totalQuantity}
                    </Text>
                  </View>
                  <StatusBadge label={row.status === 'VOID' ? 'VOID' : 'Active'} tone={row.status === 'VOID' ? 'danger' : 'success'} />
                </View>
              ))
            )}
          </Card>
        </>
      ) : null}
    </Screen>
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
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
});

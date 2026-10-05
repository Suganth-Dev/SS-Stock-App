import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { reportService, type ExpenseReport } from '../../services/reportService';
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

export function ExpenseReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('month');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('month', 4));
  const [report, setReport] = useState<ExpenseReport | null>(null);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setFinancialYearStartMonth(company.financialYearStartMonth);
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getExpenseReport(companyId, range).then(setReport);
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
                exportService.downloadExcel(reportExportService.buildExpenseWorkbook(report, range, companyName), `${companyName}_Expense_Report`),
              onShare: () =>
                exportService.shareExcel(reportExportService.buildExpenseWorkbook(report, range, companyName), `${companyName}_Expense_Report`),
            }}
            pdf={{
              onDownload: () =>
                exportService.downloadPdf(
                  pdfReportService.buildExpenseReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Expense_Report`,
                ),
              onShare: () =>
                exportService.sharePdf(
                  pdfReportService.buildExpenseReportPdf(report, range, companyName, companyLogoUri),
                  `${companyName}_Expense_Report`,
                ),
            }}
            csv={{
              onDownload: () =>
                exportService.downloadCsv(reportExportService.buildExpenseWorkbook(report, range, companyName), `${companyName}_Expense_Report`, 'Expenses'),
              onShare: () =>
                exportService.shareCsv(reportExportService.buildExpenseWorkbook(report, range, companyName), `${companyName}_Expense_Report`, 'Expenses'),
            }}
          />

          <Card style={styles.card}>
            <Text style={styles.totalLabel}>Total Expenses</Text>
            <Text style={styles.totalValue}>{formatCurrency(report.total)}</Text>
          </Card>

          <Card style={styles.card}>
            <Text style={typography.h3}>By Category</Text>
            <View style={styles.spacer} />
            {report.byCategory.length === 0 ? (
              <Text style={styles.empty}>No expenses in this period.</Text>
            ) : (
              report.byCategory.map((row) => (
                <View key={row.category} style={styles.tableRow}>
                  <View style={styles.tableText}>
                    <Text style={typography.body}>{row.category}</Text>
                    <Text style={styles.tableSubtitle}>{row.count} entr{row.count === 1 ? 'y' : 'ies'}</Text>
                  </View>
                  <Text style={styles.tableValue}>{formatCurrency(row.total)}</Text>
                </View>
              ))
            )}
          </Card>

          {report.monthly.length > 1 ? (
            <Card style={styles.card}>
              <Text style={typography.h3}>Monthly Breakdown</Text>
              <View style={styles.spacer} />
              {report.monthly.map((row) => (
                <View key={row.label} style={styles.tableRow}>
                  <Text style={typography.body}>{row.label}</Text>
                  <Text style={styles.tableValue}>{formatCurrency(row.total)}</Text>
                </View>
              ))}
            </Card>
          ) : null}

          <Card style={styles.card}>
            <Text style={typography.h3}>All Expenses</Text>
            <View style={styles.spacer} />
            {report.expenses.length === 0 ? (
              <Text style={styles.empty}>No expenses in this period.</Text>
            ) : (
              report.expenses.map((row) => (
                <View key={row.id} style={styles.tableRow}>
                  <View style={styles.tableText}>
                    <Text style={typography.body}>{row.description || row.category}</Text>
                    <Text style={styles.tableSubtitle}>
                      {row.category} · {row.date.toLocaleDateString()}
                    </Text>
                  </View>
                  <Text style={styles.tableValue}>{formatCurrency(row.amount)}</Text>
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
  totalLabel: { ...typography.body, color: colors.textSecondary },
  totalValue: { ...typography.h1, color: colors.primary, marginTop: spacing.xs },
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

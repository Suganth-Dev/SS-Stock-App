import React, { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { DateRangePicker } from '../../components/DateRangePicker';
import { ExportBar } from '../../components/ExportBar';
import { reportService } from '../../services/reportService';
import { reportExportService } from '../../services/reportExportService';
import { exportService } from '../../services/exportService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { resolveDateRange, type DateRange, type DateRangePreset } from '../../utils/dateRanges';
import { colors, spacing, typography } from '../../theme';
import type { Company } from '../../db/repositories/companyRepository';

function filenameSafeDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function ConsolidatedReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [company, setCompany] = useState<Company | null>(null);
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);
  const [preset, setPreset] = useState<DateRangePreset>('financial_year');
  const [range, setRange] = useState<DateRange>(() => resolveDateRange('financial_year', 4));

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((row) => {
      if (row) {
        setCompany(row);
        setFinancialYearStartMonth(row.financialYearStartMonth);
      }
    });
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleRangeChange = (nextPreset: DateRangePreset, nextRange: DateRange) => {
    setPreset(nextPreset);
    setRange(nextRange);
  };

  /**
   * Every underlying report is fetched via the exact same reportService functions the
   * individual report screens use — never recalculated here — so the workbook's numbers can
   * never drift from what a reader would see by opening each report screen for this same
   * company and range.
   */
  const buildWorkbook = async () => {
    if (!company) {
      throw new Error('Business details are still loading — try again in a moment.');
    }
    const [sales, purchases, stock, profit, party, expense, gst, payment, returns, challan, monthly] = await Promise.all([
      reportService.getSalesReport(companyId, range),
      reportService.getPurchaseReport(companyId, range),
      reportService.getStockReport(companyId, range),
      reportService.getProfitReport(companyId, range),
      reportService.getPartyReport(companyId, 'all'),
      reportService.getExpenseReport(companyId, range),
      reportService.getGstReport(companyId, range),
      reportService.getPaymentReport(companyId, range),
      reportService.getReturnsReport(companyId, range),
      reportService.getChallanReport(companyId, range),
      reportService.getMonthlyBreakdown(companyId, range),
    ]);
    return reportExportService.buildConsolidatedWorkbook(company, range, {
      sales,
      purchases,
      stock,
      profit,
      party,
      expense,
      gst,
      payment,
      returns,
      challan,
      monthly,
    });
  };

  const filename = `${(company?.name ?? 'Business').replace(/\s+/g, '_')}_Report_${filenameSafeDate(range.startDate)}_to_${filenameSafeDate(range.endDate)}`;

  return (
    <Screen>
      <Card style={styles.introCard}>
        <Text style={typography.h3}>Complete Business Report</Text>
        <Text style={styles.hint}>
          One Excel workbook covering Sales, Purchases, Stock, Profit, Payments, Expenses, GST, Party Balances,
          Returns and Delivery Challans for the selected date range — plus a month-by-month summary when the range
          spans more than one month. Covers the currently active business only.
        </Text>
      </Card>

      <DateRangePicker preset={preset} range={range} financialYearStartMonth={financialYearStartMonth} onChange={handleRangeChange} />

      <ExportBar
        excel={{
          onDownload: async () => exportService.downloadExcel(await buildWorkbook(), filename),
          onShare: async () => exportService.shareExcel(await buildWorkbook(), filename),
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  introCard: { marginBottom: spacing.md },
  hint: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm },
});

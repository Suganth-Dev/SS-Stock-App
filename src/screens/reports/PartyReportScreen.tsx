import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { ExportBar } from '../../components/ExportBar';
import { reportService, type PartyReport } from '../../services/reportService';
import { reportExportService } from '../../services/reportExportService';
import { pdfReportService } from '../../services/pdfReportService';
import { exportService } from '../../services/exportService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';

type Filter = 'all' | 'customer' | 'supplier';

function formatCurrency(value: number): string {
  return `₹${Math.round(Math.abs(value)).toLocaleString('en-IN')}`;
}

export function PartyReportScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [companyName, setCompanyName] = useState('Business');
  const [companyLogoUri, setCompanyLogoUri] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [report, setReport] = useState<PartyReport | null>(null);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setCompanyName(company.name);
        setCompanyLogoUri(company.logoUri);
      }
    });
    reportService.getPartyReport(companyId, filter).then(setReport);
  }, [companyId, filter]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen>
      <View style={styles.toggleRow}>
        <ToggleChip label="All" active={filter === 'all'} onPress={() => setFilter('all')} />
        <ToggleChip label="Customers" active={filter === 'customer'} onPress={() => setFilter('customer')} />
        <ToggleChip label="Suppliers" active={filter === 'supplier'} onPress={() => setFilter('supplier')} />
      </View>

      {report ? (
        <>
          <ExportBar
            excel={{
              onDownload: () =>
                exportService.downloadExcel(reportExportService.buildPartyWorkbook(report, companyName), `${companyName}_Party_Report`),
              onShare: () => exportService.shareExcel(reportExportService.buildPartyWorkbook(report, companyName), `${companyName}_Party_Report`),
            }}
            pdf={{
              onDownload: () =>
                exportService.downloadPdf(
                  pdfReportService.buildPartyReportPdf(report, companyName, companyLogoUri),
                  `${companyName}_Party_Report`,
                ),
              onShare: () =>
                exportService.sharePdf(
                  pdfReportService.buildPartyReportPdf(report, companyName, companyLogoUri),
                  `${companyName}_Party_Report`,
                ),
            }}
            csv={{
              onDownload: () =>
                exportService.downloadCsv(reportExportService.buildPartyWorkbook(report, companyName), `${companyName}_Party_Report`, 'Parties'),
              onShare: () =>
                exportService.shareCsv(reportExportService.buildPartyWorkbook(report, companyName), `${companyName}_Party_Report`, 'Parties'),
            }}
          />

          <Card style={styles.card}>
            <View style={styles.statGrid}>
              <Stat label="Total Receivable" value={formatCurrency(report.totalReceivable)} color={colors.success} />
              <Stat label="Total Payable" value={formatCurrency(report.totalPayable)} color={colors.danger} />
            </View>
          </Card>

          <Card style={styles.card}>
            {report.rows.length === 0 ? (
              <Text style={styles.empty}>No parties yet.</Text>
            ) : (
              report.rows.map((row) => (
                <View key={row.partyId} style={styles.tableRow}>
                  <View style={styles.tableText}>
                    <Text style={typography.body}>{row.name}</Text>
                    <Text style={styles.tableSubtitle}>{row.type}</Text>
                  </View>
                  <Text style={[styles.tableValue, { color: row.balance > 0 ? colors.success : row.balance < 0 ? colors.danger : colors.textMuted }]}>
                    {row.balance === 0 ? '₹0' : formatCurrency(row.balance)}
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
  tableValue: { ...typography.body, fontWeight: '700' },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
  hint: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginVertical: spacing.lg },
});

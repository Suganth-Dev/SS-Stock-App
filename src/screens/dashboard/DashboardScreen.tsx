import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { BarChart } from 'react-native-gifted-charts';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { companyService } from '../../services/companyService';
import { notificationService } from '../../services/notificationService';
import { accountService, type AccountBalances } from '../../services/accountService';
import { dashboardService, type DashboardPeriod, type DashboardSummary, type TrendPoint } from '../../services/dashboardService';
import { useCompanyStore } from '../../store/companyStore';
import { useNotificationStore } from '../../store/notificationStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { Company } from '../../db/repositories/companyRepository';

const PERIODS: { label: string; value: DashboardPeriod }[] = [
  { label: 'Today', value: 'today' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
];

function formatCurrency(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

function formatCompactCurrency(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1e7) return `₹${(value / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `₹${(value / 1e5).toFixed(1)}L`;
  if (abs >= 1e3) return `₹${(value / 1e3).toFixed(1)}K`;
  return formatCurrency(value);
}

export function DashboardScreen() {
  // Untyped: this jumps across navigators (tab → nested stacks), which React Navigation's
  // per-navigator typing doesn't model cleanly (see the Phase 1 note on this same pattern).
  const navigation = useNavigation<any>();
  const activeCompanyId = useCompanyStore((s) => s.activeCompanyId);
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);

  const [company, setCompany] = useState<Company | null>(null);
  const [period, setPeriod] = useState<DashboardPeriod>('today');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [balances, setBalances] = useState<AccountBalances | null>(null);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      if (activeCompanyId != null) {
        companyService.getCompany(activeCompanyId).then((row) => {
          if (!cancelled) setCompany(row ?? null);
        });
        notificationService.countUnread(activeCompanyId).then((count) => {
          if (!cancelled) setUnreadCount(count);
        });
        dashboardService.getSummary(activeCompanyId, period).then((data) => {
          if (!cancelled) setSummary(data);
        });
        dashboardService.getSalesTrend(activeCompanyId).then((data) => {
          if (!cancelled) setTrend(data);
        });
        accountService.getBalances(activeCompanyId).then((data) => {
          if (!cancelled) setBalances(data);
        });
      }
      return () => {
        cancelled = true;
      };
    }, [activeCompanyId, period, setUnreadCount]),
  );

  const chartData = trend.map((point) => ({ value: point.value, label: point.label, frontColor: colors.primary }));
  const maxTrendValue = Math.max(1, ...trend.map((point) => point.value));

  const todaySales = trend[trend.length - 1]?.value ?? 0;
  const yesterdaySales = trend[trend.length - 2]?.value ?? 0;
  const salesTrendPercent = period === 'today' && yesterdaySales > 0 ? ((todaySales - yesterdaySales) / yesterdaySales) * 100 : null;

  return (
    <Screen>
      <View style={styles.headerRow}>
        <Pressable style={styles.header} onPress={() => navigation.navigate('More', { screen: 'Companies' })}>
          <Text style={typography.h1}>{company?.name ?? 'Your Business'}</Text>
          <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          hitSlop={8}
          style={styles.searchButton}
          onPress={() => navigation.navigate('More', { screen: 'GlobalSearch' })}
        >
          <Ionicons name="search-outline" size={20} color={colors.primary} />
        </Pressable>
      </View>
      <Text style={styles.subtitle}>{company?.businessType || 'Tap to switch business'}</Text>

      <View style={styles.periodRow}>
        {PERIODS.map((item) => (
          <Pressable
            key={item.value}
            style={[styles.periodChip, period === item.value && styles.periodChipActive]}
            onPress={() => setPeriod(item.value)}
          >
            <Text style={[styles.periodChipText, period === item.value && styles.periodChipTextActive]}>{item.label}</Text>
          </Pressable>
        ))}
      </View>

      {summary ? (
        <>
          {summary.stock.lowStockCount > 0 || summary.stock.outOfStockCount > 0 ? (
            <Pressable onPress={() => navigation.navigate('More', { screen: 'Notifications' })}>
              <Card style={styles.alertsCard}>
                <Text style={typography.h3}>Alerts</Text>
                <View style={styles.spacer} />
                {summary.stock.outOfStockCount > 0 ? (
                  <View style={styles.alertRow}>
                    <View style={[styles.alertDot, { backgroundColor: colors.danger }]} />
                    <Text style={styles.alertText}>{summary.stock.outOfStockCount} Out of Stock</Text>
                  </View>
                ) : null}
                {summary.stock.lowStockCount > 0 ? (
                  <View style={styles.alertRow}>
                    <View style={[styles.alertDot, { backgroundColor: colors.warning }]} />
                    <Text style={styles.alertText}>{summary.stock.lowStockCount} Low Stock</Text>
                  </View>
                ) : null}
                <Text style={styles.tapHint}>Tap to view alerts</Text>
              </Card>
            </Pressable>
          ) : null}

          <Pressable onPress={() => navigation.navigate('More', { screen: 'PartyReport' })}>
            <Card style={styles.card}>
              <View style={styles.statGrid}>
                <Stat
                  label="Sales"
                  value={formatCurrency(summary.totalSales)}
                  color={colors.primary}
                  icon="trending-up-outline"
                  trendPercent={salesTrendPercent}
                />
                <Stat label="Purchase" value={formatCurrency(summary.totalPurchases)} color={colors.indigo} icon="cart-outline" />
                <Stat label="Profit" value={formatCurrency(summary.grossProfit)} color={colors.success} icon="cash-outline" />
                <Stat label="Receivable" value={formatCurrency(summary.totalReceivable)} color={colors.warning} icon="arrow-down-circle-outline" />
                <Stat label="Payable" value={formatCurrency(summary.totalPayable)} color={colors.danger} icon="arrow-up-circle-outline" />
              </View>
              <Text style={styles.tapHint}>Tap for receivables & payables breakdown</Text>
            </Card>
          </Pressable>

          {balances ? (
            <Pressable onPress={() => navigation.navigate('More', { screen: 'PaymentSettings' })}>
              <Card style={styles.card}>
                <Text style={typography.h3}>Cash & Bank</Text>
                <View style={styles.spacer} />
                <View style={styles.statGrid}>
                  <Stat label="Cash" value={formatCurrency(balances.cash)} color={colors.emerald} icon="wallet-outline" />
                  <Stat label="Bank" value={formatCurrency(balances.bank)} color={colors.primary} icon="business-outline" />
                  <Stat label="UPI" value={formatCurrency(balances.upi)} color={colors.accent} icon="phone-portrait-outline" />
                  <Stat label="Other" value={formatCurrency(balances.other)} color={colors.textSecondary} icon="ellipsis-horizontal-circle-outline" />
                </View>
                <Text style={styles.tapHint}>Tap to set opening balances</Text>
              </Card>
            </Pressable>
          ) : null}

          <Card style={styles.card}>
            <Text style={typography.h3}>Stock</Text>
            <View style={styles.spacer} />
            <View style={styles.statGrid}>
              <Stat label="Total Quantity" value={String(summary.stock.totalQuantity)} color={colors.primary} icon="cube-outline" />
              <Stat
                label="Stock Value"
                value={formatCompactCurrency(summary.stock.totalValueAtPurchasePrice)}
                color={colors.indigo}
                icon="pricetags-outline"
              />
              <Stat label="Low Stock" value={String(summary.stock.lowStockCount)} color={colors.warning} icon="alert-circle-outline" />
              <Stat label="Out of Stock" value={String(summary.stock.outOfStockCount)} color={colors.danger} icon="close-circle-outline" />
            </View>
          </Card>

          <Card style={styles.card}>
            <Text style={typography.h3}>Sales — Last 7 Days</Text>
            <View style={styles.spacer} />
            {trend.some((point) => point.value > 0) ? (
              <BarChart
                data={chartData}
                height={140}
                barWidth={22}
                spacing={20}
                roundedTop
                noOfSections={4}
                maxValue={Math.ceil(maxTrendValue * 1.2)}
                yAxisThickness={0}
                xAxisColor={colors.border}
                xAxisLabelTextStyle={{ color: colors.textSecondary, fontSize: 11 }}
                yAxisTextStyle={{ color: colors.textSecondary, fontSize: 10 }}
                hideRules
              />
            ) : (
              <Text style={styles.emptyText}>No sales in the last 7 days yet.</Text>
            )}
          </Card>

          <Card style={styles.card}>
            <Text style={typography.h3}>Recent Sales</Text>
            <View style={styles.spacer} />
            {summary.recentSales.length === 0 ? (
              <Text style={styles.emptyText}>No sales yet.</Text>
            ) : (
              summary.recentSales.map((sale) => (
                <Pressable
                  key={sale.id}
                  style={styles.listRow}
                  onPress={() => navigation.navigate('Sales', { screen: 'SaleDetail', params: { saleId: sale.id } })}
                >
                  <Text style={typography.body}>{sale.invoiceNumber}</Text>
                  <Text style={styles.listValue}>{formatCurrency(sale.total)}</Text>
                </Pressable>
              ))
            )}
          </Card>

          <Card style={styles.card}>
            <Text style={typography.h3}>Recent Purchases</Text>
            <View style={styles.spacer} />
            {summary.recentPurchases.length === 0 ? (
              <Text style={styles.emptyText}>No purchases yet.</Text>
            ) : (
              summary.recentPurchases.map((purchase) => (
                <Pressable
                  key={purchase.id}
                  style={styles.listRow}
                  onPress={() => navigation.navigate('More', { screen: 'PurchaseDetail', params: { purchaseId: purchase.id } })}
                >
                  <Text style={typography.body}>{purchase.purchaseNumber}</Text>
                  <Text style={styles.listValue}>{formatCurrency(purchase.total)}</Text>
                </Pressable>
              ))
            )}
          </Card>

          <Card>
            <Text style={typography.h3}>Low Stock</Text>
            <View style={styles.spacer} />
            {summary.lowStockItems.length === 0 ? (
              <Text style={styles.emptyText}>Everything is well stocked.</Text>
            ) : (
              summary.lowStockItems.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.listRow}
                  onPress={() => navigation.navigate('Items', { screen: 'ItemDetail', params: { itemId: item.id } })}
                >
                  <Text style={typography.body}>{item.name}</Text>
                  <Text style={[styles.listValue, { color: item.stockAlertState === 'OUT_OF_STOCK' ? colors.danger : colors.warning }]}>
                    {item.currentStock} left
                  </Text>
                </Pressable>
              ))
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

interface StatProps {
  label: string;
  value: string;
  color?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  trendPercent?: number | null;
}

function Stat({ label, value, color, icon, trendPercent }: StatProps) {
  const tint = color ?? colors.primary;
  return (
    <View style={styles.stat}>
      {icon ? (
        <View style={[styles.statIcon, { backgroundColor: `${tint}1A` }]}>
          <Ionicons name={icon} size={14} color={tint} />
        </View>
      ) : null}
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {trendPercent != null ? (
        <Text style={[styles.statTrend, { color: trendPercent >= 0 ? colors.success : colors.danger }]}>
          {trendPercent >= 0 ? '↑' : '↓'} {Math.abs(trendPercent).toFixed(1)}% vs yesterday
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexShrink: 1 },
  searchButton: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  periodRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  periodChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  periodChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  periodChipText: { ...typography.label, color: colors.textPrimary },
  periodChipTextActive: { color: '#fff' },
  card: { marginBottom: spacing.lg },
  alertsCard: { marginBottom: spacing.lg, borderWidth: 1, borderColor: colors.dangerLight },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  alertDot: { width: 10, height: 10, borderRadius: 5 },
  alertText: { ...typography.body, color: colors.textPrimary },
  spacer: { height: spacing.sm },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: { width: '44%' },
  statIcon: {
    width: 26,
    height: 26,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  statValue: { ...typography.cardValue, color: colors.textPrimary },
  statLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  statTrend: { ...typography.caption, fontWeight: '700', marginTop: 2 },
  tapHint: { ...typography.caption, color: colors.textMuted, marginTop: spacing.sm, textAlign: 'right' },
  emptyText: { ...typography.body, color: colors.textSecondary },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  listValue: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
});

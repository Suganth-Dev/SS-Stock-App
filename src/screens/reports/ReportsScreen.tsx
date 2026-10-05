import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

type ReportMenuScreen =
  | 'SalesReport'
  | 'PurchaseReport'
  | 'StockReport'
  | 'ProfitReport'
  | 'PartyReport'
  | 'ExpenseReport'
  | 'GstReport'
  | 'PaymentReport'
  | 'ReturnsReport'
  | 'ChallanReport';

interface ReportMenuItem {
  label: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  screen: ReportMenuScreen;
}

const menuItems: ReportMenuItem[] = [
  { label: 'Sales Report', description: 'By invoice, item or customer', icon: 'receipt-outline', screen: 'SalesReport' },
  { label: 'Purchase Report', description: 'By purchase, item or supplier', icon: 'cart-outline', screen: 'PurchaseReport' },
  { label: 'Stock Report', description: 'Valuation and movement history', icon: 'cube-outline', screen: 'StockReport' },
  { label: 'Profit Report', description: 'Gross profit, margin, item-wise', icon: 'trending-up-outline', screen: 'ProfitReport' },
  { label: 'Party Report', description: 'Customer & supplier balances', icon: 'people-outline', screen: 'PartyReport' },
  { label: 'Expense Report', description: 'By category and month', icon: 'wallet-outline', screen: 'ExpenseReport' },
  { label: 'GST Report', description: 'Tax collected vs paid, net payable', icon: 'document-text-outline', screen: 'GstReport' },
  { label: 'Payment Report', description: 'Received vs paid, Cash/Bank/UPI breakdown', icon: 'swap-horizontal-outline', screen: 'PaymentReport' },
  { label: 'Returns Report', description: 'Sales and purchase returns', icon: 'arrow-undo-outline', screen: 'ReturnsReport' },
  { label: 'Delivery Challan Report', description: 'Challans sent, active vs voided', icon: 'document-outline', screen: 'ChallanReport' },
];

export function ReportsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();

  return (
    <Screen scroll={false}>
      <FlatList
        data={menuItems}
        keyExtractor={(item) => item.screen}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListHeaderComponent={
          <>
            <Pressable
              style={({ pressed }) => [styles.consolidatedRow, pressed && styles.rowPressed]}
              onPress={() => navigation.navigate('ConsolidatedReport')}
            >
              <Ionicons name="albums-outline" size={22} color="#fff" />
              <View style={styles.rowText}>
                <Text style={styles.consolidatedLabel}>Complete Business Report</Text>
                <Text style={styles.consolidatedDescription}>Every report, one Excel workbook, any date range</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#fff" />
            </Pressable>
            <Text style={styles.sectionLabel}>INDIVIDUAL REPORTS</Text>
          </>
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => navigation.navigate(item.screen)}
          >
            <Ionicons name={item.icon} size={20} color={colors.primary} />
            <View style={styles.rowText}>
              <Text style={typography.body}>{item.label}</Text>
              <Text style={styles.description}>{item.description}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
        ListFooterComponent={<Text style={styles.footer}>Every report can be exported to Excel, CSV or PDF.</Text>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  consolidatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  consolidatedLabel: { ...typography.body, color: '#fff', fontWeight: '700' },
  consolidatedDescription: { ...typography.caption, color: '#fff', opacity: 0.85, marginTop: 2 },
  sectionLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
  },
  rowPressed: { opacity: 0.7 },
  rowText: { flex: 1 },
  description: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  footer: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.lg },
});

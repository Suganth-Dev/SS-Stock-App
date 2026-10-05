import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { itemService } from '../../services/itemService';
import { unitService } from '../../services/unitService';
import { stockService, type StockMovementWithBalance, type StockSummary } from '../../services/stockService';
import { MOVEMENT_TYPE_LABELS } from '../../utils/stockMovementLabels';
import { colors, radius, spacing, typography } from '../../theme';
import type { StockStackParamList } from '../../navigation/StockStack';

type Props = NativeStackScreenProps<StockStackParamList, 'StockHistory'>;

function formatQuantity(value: number): string {
  return value % 1 === 0 ? String(value) : value.toFixed(2);
}

export function StockHistoryScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<StockStackParamList>>();
  const { itemId } = route.params;

  const [unitLabel, setUnitLabel] = useState('');
  const [summary, setSummary] = useState<StockSummary | null>(null);
  const [movements, setMovements] = useState<StockMovementWithBalance[]>([]);

  const load = useCallback(async () => {
    const item = await itemService.getItem(itemId);
    if (!item) return;
    navigation.setOptions({ title: item.name });
    const units = await unitService.listUnits(item.companyId);
    setUnitLabel(units.find((u) => u.id === item.primaryUnitId)?.name ?? '');
    const detail = await stockService.getStockDetail(itemId);
    setSummary(detail.summary);
    setMovements(detail.movements);
  }, [itemId, navigation]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen scroll={false}>
      {summary ? (
        <Card style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <SummaryStat label="Opening Stock" value={`${formatQuantity(summary.openingStock)} ${unitLabel}`} />
            <SummaryStat label="Remaining Stock" value={`${formatQuantity(summary.currentStock)} ${unitLabel}`} emphasize />
          </View>
          <View style={styles.divider} />
          <View style={styles.summaryRow}>
            <SummaryStat label="Total Stock In" value={`${formatQuantity(summary.totalStockIn)} ${unitLabel}`} color={colors.success} />
            <SummaryStat label="Total Purchase" value={`₹${summary.totalPurchaseAmount.toFixed(2)}`} color={colors.success} />
          </View>
          <View style={styles.summaryRow}>
            <SummaryStat label="Total Stock Out" value={`${formatQuantity(summary.totalStockOut)} ${unitLabel}`} color={colors.danger} />
            <SummaryStat label="Total Sales" value={`₹${summary.totalSalesAmount.toFixed(2)}`} color={colors.danger} />
          </View>
        </Card>
      ) : null}

      <Text style={styles.sectionTitle}>All Entries</Text>

      <FlatList
        style={styles.list}
        data={movements}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <View style={styles.entryRow}>
            <View style={styles.entryText}>
              <Text style={typography.body}>{MOVEMENT_TYPE_LABELS[item.type]}</Text>
              <Text style={styles.entryDate}>{item.createdAt.toLocaleString()}</Text>
              {item.reason ? <Text style={styles.entryReason}>{item.reason}</Text> : null}
              {item.batchNumber || item.expiryDate ? (
                <Text style={styles.entryReason}>
                  {item.batchNumber ? `Batch: ${item.batchNumber}` : null}
                  {item.batchNumber && item.expiryDate ? ' · ' : null}
                  {item.expiryDate ? `Expires: ${item.expiryDate.toLocaleDateString()}` : null}
                </Text>
              ) : null}
            </View>
            <View style={styles.entryAmounts}>
              <Text style={[styles.entryQuantity, { color: item.quantity >= 0 ? colors.success : colors.danger }]}>
                {item.quantity >= 0 ? '+' : ''}
                {formatQuantity(item.quantity)}
              </Text>
              <Text style={styles.entryBalance}>Balance: {formatQuantity(item.balanceAfter)}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No stock activity yet.</Text>}
      />

      <View style={styles.actionRow}>
        <Button label="Stock In" onPress={() => navigation.navigate('StockIn', { itemId })} style={styles.actionButton} />
        <Button
          label="Stock Out"
          variant="danger"
          onPress={() => navigation.navigate('StockOut', { itemId })}
          style={styles.actionButton}
        />
      </View>
    </Screen>
  );
}

function SummaryStat({ label, value, color, emphasize }: { label: string; value: string; color?: string; emphasize?: boolean }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={[styles.summaryValue, emphasize && styles.summaryValueEmphasis, color ? { color } : null]}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: { marginBottom: spacing.md, gap: spacing.sm },
  summaryRow: { flexDirection: 'row', gap: spacing.md },
  summaryStat: { flex: 1 },
  summaryValue: { ...typography.cardValue, color: colors.textPrimary },
  summaryValueEmphasis: { color: colors.primary },
  summaryLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
  sectionTitle: { ...typography.h3, marginBottom: spacing.sm },
  list: { flex: 1 },
  listContent: { paddingBottom: spacing.md },
  entryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  entryText: { flex: 1 },
  entryDate: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  entryReason: { ...typography.caption, color: colors.textMuted, marginTop: 2, fontStyle: 'italic' },
  entryAmounts: { alignItems: 'flex-end' },
  entryQuantity: { ...typography.body, fontWeight: '700' },
  entryBalance: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
  actionRow: { flexDirection: 'row', gap: spacing.md, paddingTop: spacing.md },
  actionButton: { flex: 1 },
});

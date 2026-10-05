import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { EmptyState } from '../../components/EmptyState';
import { stockService, type ItemWithStock, type StockOverview } from '../../services/stockService';
import { companyService } from '../../services/companyService';
import { categoryService } from '../../services/categoryService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { StockStackParamList } from '../../navigation/StockStack';
import type { Item } from '../../db/repositories/itemRepository';

type Filter = 'ALL' | 'LOW_STOCK' | 'OUT_OF_STOCK';

const STATUS_DOT: Record<Item['stockAlertState'], string> = {
  NORMAL: colors.success,
  LOW_STOCK: colors.warning,
  OUT_OF_STOCK: colors.danger,
};

function formatCurrency(value: number): string {
  return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function StockListScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<StockStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [items, setItems] = useState<ItemWithStock[]>([]);
  const [overview, setOverview] = useState<StockOverview | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const [businessName, setBusinessName] = useState<string | undefined>();
  const [categoryNameById, setCategoryNameById] = useState<Record<number, string>>({});

  const load = useCallback(() => {
    stockService.listItemsWithStock(companyId, { search: search.trim() || undefined }).then(setItems);
    stockService.getCompanyStockOverview(companyId).then(setOverview);
    companyService.getCompany(companyId).then((company) => setBusinessName(company?.name));
    categoryService.listCategories(companyId).then((rows) => {
      setCategoryNameById(Object.fromEntries(rows.map((c) => [c.id, c.name])));
    });
  }, [companyId, search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visibleItems = useMemo(() => {
    if (filter === 'ALL') return items;
    return items.filter((item) => item.stockAlertState === filter);
  }, [items, filter]);

  return (
    <Screen scroll={false}>
      {businessName ? <Text style={styles.businessName}>{businessName}</Text> : null}
      {overview ? (
        <Card style={styles.overviewCard}>
          <View style={styles.overviewRow}>
            <OverviewStat label="Stock Value (Cost)" value={formatCurrency(overview.totalValueAtPurchasePrice)} />
            <OverviewStat label="Stock Value (Sale)" value={formatCurrency(overview.totalValueAtSellingPrice)} />
          </View>
          <View style={styles.overviewRow}>
            <OverviewStat label="Total Quantity" value={String(overview.totalQuantity)} />
            <OverviewStat label="Low / Out" value={`${overview.lowStockCount} / ${overview.outOfStockCount}`} />
          </View>
        </Card>
      ) : null}

      <Input placeholder="Search item name or barcode" value={search} onChangeText={setSearch} />

      <View style={styles.chipRow}>
        <FilterChip label="All" active={filter === 'ALL'} onPress={() => setFilter('ALL')} />
        <FilterChip label="Low Stock" active={filter === 'LOW_STOCK'} onPress={() => setFilter('LOW_STOCK')} />
        <FilterChip label="Out of Stock" active={filter === 'OUT_OF_STOCK'} onPress={() => setFilter('OUT_OF_STOCK')} />
      </View>

      <FlatList
        style={styles.list}
        data={visibleItems}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => navigation.navigate('StockHistory', { itemId: item.id })}>
            <View style={styles.thumbnail}>
              {item.imageUri ? (
                <Image source={{ uri: item.imageUri }} style={styles.thumbnailImage} />
              ) : (
                <Ionicons name="image-outline" size={20} color={colors.textMuted} />
              )}
            </View>
            <View style={styles.rowText}>
              <Text style={typography.body} numberOfLines={1}>{item.name}</Text>
              {item.categoryId != null && categoryNameById[item.categoryId] ? (
                <Text style={styles.categoryLabel}>{categoryNameById[item.categoryId]}</Text>
              ) : null}
              <Text style={styles.rowSubtitle}>
                Cost ₹{item.purchasePrice.toFixed(2)} · Sale ₹{item.sellingPrice.toFixed(2)}
              </Text>
            </View>
            <View style={styles.rowStock}>
              <Text style={styles.rowStockValue}>{item.currentStock}</Text>
              <View style={[styles.statusDot, { backgroundColor: STATUS_DOT[item.stockAlertState] }]} />
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          items.length === 0 ? (
            <EmptyState
              icon="cube-outline"
              title="No Items Yet"
              description="Add your first item to start tracking stock."
              actionLabel="+ Add Item"
              onAction={() => (navigation as any).navigate('Items', { screen: 'AddItem' })}
            />
          ) : (
            <Text style={styles.empty}>No items match this filter.</Text>
          )
        }
      />
    </Screen>
  );
}

function OverviewStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.overviewStat}>
      <Text style={styles.overviewValue}>{value}</Text>
      <Text style={styles.overviewLabel}>{label}</Text>
    </View>
  );
}

function FilterChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.chip, active && styles.chipActive]} onPress={onPress}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  businessName: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  overviewCard: { marginBottom: spacing.md, gap: spacing.sm },
  overviewRow: { flexDirection: 'row', gap: spacing.md },
  overviewStat: { flex: 1 },
  overviewValue: { ...typography.cardValue, color: colors.textPrimary },
  overviewLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  chipRow: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.body, color: colors.textPrimary },
  chipTextActive: { color: '#fff' },
  list: { flex: 1 },
  listContent: { paddingBottom: spacing.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  thumbnail: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbnailImage: { width: '100%', height: '100%' },
  rowText: { flex: 1 },
  categoryLabel: { ...typography.caption, color: colors.primary, marginTop: 2 },
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  rowStock: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowStockValue: { ...typography.h3, color: colors.textPrimary },
  statusDot: { width: 10, height: 10, borderRadius: 5 },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
});

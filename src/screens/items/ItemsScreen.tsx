import React, { useCallback, useLayoutEffect, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Input } from '../../components/Input';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge, type StatusTone } from '../../components/StatusBadge';
import { categoryService } from '../../services/categoryService';
import { stockService, type ItemWithStock } from '../../services/stockService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { ItemsStackParamList } from '../../navigation/ItemsStack';
import type { Item } from '../../db/repositories/itemRepository';

const STOCK_STATUS: Record<Item['stockAlertState'], { label: string; tone: StatusTone }> = {
  NORMAL: { label: 'In Stock', tone: 'success' },
  LOW_STOCK: { label: 'Low Stock', tone: 'warning' },
  OUT_OF_STOCK: { label: 'Out of Stock', tone: 'danger' },
};

interface CategoryChip {
  id: number | null;
  name: string;
}

export function ItemsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<ItemsStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [items, setItems] = useState<ItemWithStock[]>([]);
  const [categoryChips, setCategoryChips] = useState<CategoryChip[]>([{ id: null, name: 'All' }]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [businessName, setBusinessName] = useState<string | undefined>();

  const load = useCallback(() => {
    stockService.listItemsWithStock(companyId, { search: search.trim() || undefined, categoryId }).then(setItems);
    categoryService.listCategories(companyId).then((rows) => {
      setCategoryChips([{ id: null, name: 'All' }, ...rows.map((c) => ({ id: c.id, name: c.name }))]);
    });
    companyService.getCompany(companyId).then((company) => setBusinessName(company?.name));
  }, [companyId, search, categoryId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerActions}>
          <Pressable hitSlop={8} onPress={() => navigation.navigate('ScanBarcode')} style={styles.headerButton}>
            <Ionicons name="barcode-outline" size={22} color="#fff" />
          </Pressable>
          <Pressable hitSlop={8} onPress={() => navigation.navigate('AddItem')} style={styles.headerButton}>
            <Ionicons name="add" size={24} color="#fff" />
          </Pressable>
        </View>
      ),
    });
  }, [navigation]);

  return (
    <Screen scroll={false}>
      {businessName ? <Text style={styles.businessName}>{businessName}</Text> : null}
      <Input placeholder="Search item name or barcode" value={search} onChangeText={setSearch} />

      <FlatList
        horizontal
        style={styles.chipList}
        data={categoryChips}
        keyExtractor={(item) => String(item.id)}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
        renderItem={({ item }) => (
          <Pressable style={[styles.chip, categoryId === item.id && styles.chipActive]} onPress={() => setCategoryId(item.id)}>
            <Text style={[styles.chipText, categoryId === item.id && styles.chipTextActive]}>{item.name}</Text>
          </Pressable>
        )}
      />

      <FlatList
        style={styles.mainList}
        data={items}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => navigation.navigate('ItemDetail', { itemId: item.id })}>
            <View style={styles.thumbnail}>
              {item.imageUri ? (
                <Image source={{ uri: item.imageUri }} style={styles.thumbnailImage} />
              ) : (
                <Ionicons name="image-outline" size={20} color={colors.textMuted} />
              )}
            </View>
            <View style={styles.rowText}>
              <Text style={typography.body} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.rowSubtitle}>
                ₹{item.sellingPrice.toFixed(2)} · Stock: {item.currentStock}
              </Text>
            </View>
            <StatusBadge label={STOCK_STATUS[item.stockAlertState].label} tone={STOCK_STATUS[item.stockAlertState].tone} />
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="cube-outline"
            title="No Items Yet"
            description="Add your first item to start managing stock and sales."
            actionLabel="+ Add Item"
            onAction={() => navigation.navigate('AddItem')}
          />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  businessName: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  headerActions: { flexDirection: 'row', gap: spacing.md, marginRight: spacing.sm },
  headerButton: { padding: spacing.xs },
  chipList: { flexGrow: 0 },
  chipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: spacing.sm },
  chip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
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
  mainList: { flex: 1 },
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
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

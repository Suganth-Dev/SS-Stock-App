import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { purchaseService } from '../../services/purchaseService';
import { partyService } from '../../services/partyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { Purchase } from '../../db/repositories/purchaseRepository';

interface PurchaseRow extends Purchase {
  supplierName: string;
}

function formatCurrency(value: number): string {
  return `₹${value.toFixed(2)}`;
}

export function PurchasesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const rows = await purchaseService.listPurchases(companyId);
    const withNames = await Promise.all(
      rows.map(async (row) => {
        if (row.partyId == null) return { ...row, supplierName: 'No Supplier' };
        const party = await partyService.getParty(row.partyId);
        return { ...row, supplierName: party?.name ?? 'Unknown Supplier' };
      }),
    );
    setPurchases(withNames);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable hitSlop={8} onPress={() => navigation.navigate('PurchaseReturns')} style={styles.headerButton}>
          <Ionicons name="arrow-undo-outline" size={22} color="#fff" />
        </Pressable>
      ),
    });
  }, [navigation]);

  const visiblePurchases = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return purchases;
    return purchases.filter(
      (item) => item.purchaseNumber.toLowerCase().includes(query) || item.supplierName.toLowerCase().includes(query),
    );
  }, [purchases, search]);

  return (
    <Screen scroll={false}>
      <Input placeholder="Search purchase number or supplier" value={search} onChangeText={setSearch} />
      <FlatList
        data={visiblePurchases}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Pressable
            style={[styles.row, item.status === 'VOID' && styles.rowVoid]}
            onPress={() => navigation.navigate('PurchaseDetail', { purchaseId: item.id })}
          >
            <View style={styles.rowText}>
              <Text style={typography.body} numberOfLines={1}>{item.purchaseNumber}</Text>
              <Text style={styles.rowSubtitle} numberOfLines={1}>
                {item.supplierName} · {item.purchaseDate.toLocaleDateString()}
              </Text>
            </View>
            <View style={styles.rowAmounts}>
              <Text style={styles.rowTotal}>{formatCurrency(item.total)}</Text>
              {item.status === 'VOID' ? (
                <StatusBadge label="VOID" tone="danger" style={styles.badge} />
              ) : item.dueAmount > 0 ? (
                <StatusBadge label={`Due ${formatCurrency(item.dueAmount)}`} tone="warning" style={styles.badge} />
              ) : (
                <StatusBadge label="Paid" tone="success" style={styles.badge} />
              )}
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="cart-outline"
            title="No Purchases Yet"
            description="Record a purchase to bring stock into your business."
            actionLabel="+ Add Purchase"
            onAction={() => navigation.navigate('AddPurchase')}
          />
        }
        ListFooterComponent={
          visiblePurchases.length > 0 ? (
            <Button label="Add Purchase" onPress={() => navigation.navigate('AddPurchase')} style={styles.addButton} />
          ) : null
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerButton: { padding: spacing.xs, marginRight: spacing.sm },
  listContent: { paddingBottom: spacing.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  rowVoid: { opacity: 0.6 },
  rowText: { flex: 1 },
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  rowAmounts: { alignItems: 'flex-end' },
  rowTotal: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  badge: { marginTop: 4 },
  addButton: { marginTop: spacing.md },
});

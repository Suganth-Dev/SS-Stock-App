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
import { saleService } from '../../services/saleService';
import { partyService } from '../../services/partyService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { SalesStackParamList } from '../../navigation/SalesStack';
import type { Sale } from '../../db/repositories/saleRepository';

interface SaleRow extends Sale {
  customerName: string;
}

function formatCurrency(value: number): string {
  return `₹${value.toFixed(2)}`;
}

export function SalesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<SalesStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [search, setSearch] = useState('');
  const [businessName, setBusinessName] = useState<string | undefined>();

  const load = useCallback(async () => {
    const rows = await saleService.listSales(companyId);
    const withNames = await Promise.all(
      rows.map(async (row) => {
        if (row.partyId == null) return { ...row, customerName: 'Walk-in Customer' };
        const party = await partyService.getParty(row.partyId);
        return { ...row, customerName: party?.name ?? 'Unknown Customer' };
      }),
    );
    setSales(withNames);
    const company = await companyService.getCompany(companyId);
    setBusinessName(company?.name);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable hitSlop={8} onPress={() => navigation.navigate('SalesReturns')} style={styles.headerButton}>
          <Ionicons name="arrow-undo-outline" size={22} color="#fff" />
        </Pressable>
      ),
    });
  }, [navigation]);

  const visibleSales = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return sales;
    return sales.filter(
      (item) => item.invoiceNumber.toLowerCase().includes(query) || item.customerName.toLowerCase().includes(query),
    );
  }, [sales, search]);

  return (
    <Screen scroll={false}>
      {businessName ? <Text style={styles.businessName}>{businessName}</Text> : null}
      <Input placeholder="Search invoice number or customer" value={search} onChangeText={setSearch} />
      <FlatList
        data={visibleSales}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Pressable
            style={[styles.row, item.status === 'VOID' && styles.rowVoid]}
            onPress={() => navigation.navigate('SaleDetail', { saleId: item.id })}
          >
            <View style={styles.rowText}>
              <Text style={typography.body} numberOfLines={1}>{item.invoiceNumber}</Text>
              <Text style={styles.rowSubtitle} numberOfLines={1}>
                {item.customerName} · {item.invoiceDate.toLocaleDateString()}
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
            icon="receipt-outline"
            title="No Sales Yet"
            description="Create your first sale to start billing customers."
            actionLabel="+ New Sale"
            onAction={() => navigation.navigate('AddSale')}
          />
        }
        ListFooterComponent={
          visibleSales.length > 0 ? <Button label="New Sale" onPress={() => navigation.navigate('AddSale')} style={styles.addButton} /> : null
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  businessName: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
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

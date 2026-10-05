import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { partyService } from '../../services/partyService';
import { partyLedgerService } from '../../services/partyLedgerService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { Party } from '../../db/repositories/partyRepository';

type Filter = 'ALL' | 'customer' | 'supplier' | 'transporter';

type Props = NativeStackScreenProps<MoreStackParamList, 'Parties'>;

function formatCurrency(value: number): string {
  return `₹${Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function PartiesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const route = useRoute<Props['route']>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [parties, setParties] = useState<Party[]>([]);
  const [balances, setBalances] = useState<Record<number, number>>({});
  const [overview, setOverview] = useState<{ totalReceivable: number; totalPayable: number } | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>(route.params?.initialFilter ?? 'ALL');

  const load = useCallback(async () => {
    const rows = await partyService.listParties(companyId, { search: search.trim() || undefined });
    setParties(rows);
    const balanceEntries = await Promise.all(rows.map((p) => partyLedgerService.getBalance(p.id)));
    const balanceMap: Record<number, number> = {};
    rows.forEach((p, index) => {
      balanceMap[p.id] = balanceEntries[index];
    });
    setBalances(balanceMap);
    partyLedgerService.getCompanyBalanceOverview(companyId).then(setOverview);
  }, [companyId, search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visibleParties = useMemo(() => {
    if (filter === 'ALL') return parties;
    if (filter === 'transporter') return parties.filter((p) => p.type === 'transporter');
    return parties.filter((p) => p.type === filter || p.type === 'both');
  }, [parties, filter]);

  return (
    <Screen scroll={false}>
      {overview ? (
        <Card style={styles.overviewCard}>
          <View style={styles.overviewRow}>
            <View style={styles.overviewStat}>
              <Text style={[styles.overviewValue, { color: colors.success }]}>{formatCurrency(overview.totalReceivable)}</Text>
              <Text style={styles.overviewLabel}>To Receive</Text>
            </View>
            <View style={styles.overviewStat}>
              <Text style={[styles.overviewValue, { color: colors.danger }]}>{formatCurrency(overview.totalPayable)}</Text>
              <Text style={styles.overviewLabel}>To Pay</Text>
            </View>
          </View>
        </Card>
      ) : null}

      <Input placeholder="Search name or mobile" value={search} onChangeText={setSearch} />

      <View style={styles.chipRow}>
        <FilterChip label="All" active={filter === 'ALL'} onPress={() => setFilter('ALL')} />
        <FilterChip label="Customers" active={filter === 'customer'} onPress={() => setFilter('customer')} />
        <FilterChip label="Suppliers" active={filter === 'supplier'} onPress={() => setFilter('supplier')} />
        <FilterChip label="Transporters" active={filter === 'transporter'} onPress={() => setFilter('transporter')} />
      </View>

      <FlatList
        style={styles.list}
        data={visibleParties}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const balance = balances[item.id] ?? 0;
          return (
            <Pressable style={styles.row} onPress={() => navigation.navigate('PartyDetail', { partyId: item.id })}>
              <View style={styles.rowText}>
                <Text style={typography.body}>{item.name}</Text>
                <Text style={styles.rowSubtitle}>{item.mobile || item.type}</Text>
              </View>
              <Text style={[styles.rowBalance, { color: balance > 0 ? colors.success : balance < 0 ? colors.danger : colors.textMuted }]}>
                {balance === 0 ? '₹0' : formatCurrency(balance)}
              </Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="people-outline"
            title="No Parties Yet"
            description="Add a customer or supplier to start billing and tracking balances."
            actionLabel="+ Add Party"
            onAction={() => navigation.navigate('AddParty')}
          />
        }
        ListFooterComponent={
          visibleParties.length > 0 ? (
            <Button label="Add Party" onPress={() => navigation.navigate('AddParty')} style={styles.addButton} />
          ) : null
        }
      />
    </Screen>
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
  overviewCard: { marginBottom: spacing.md },
  overviewRow: { flexDirection: 'row', gap: spacing.md },
  overviewStat: { flex: 1 },
  overviewValue: { ...typography.cardValue },
  overviewLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.sm },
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
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  rowText: { flex: 1 },
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  rowBalance: { ...typography.body, fontWeight: '700' },
  addButton: { marginTop: spacing.md },
});

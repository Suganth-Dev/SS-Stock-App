import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { partyLedgerService } from '../../services/partyLedgerService';
import { partyService } from '../../services/partyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { Payment } from '../../db/repositories/paymentRepository';

function formatCurrency(value: number): string {
  return `₹${value.toFixed(2)}`;
}

function resolvePartyName(partyNames: Record<number, string>, partyId: number | null): string {
  if (partyId == null) return 'Walk-in / No Party';
  return partyNames[partyId] ?? 'Unknown Party';
}

export function PaymentsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [payments, setPayments] = useState<Payment[]>([]);
  const [partyNames, setPartyNames] = useState<Record<number, string>>({});
  const [search, setSearch] = useState('');
  const [overview, setOverview] = useState<{ totalReceivable: number; totalPayable: number } | null>(null);

  const load = useCallback(async () => {
    const [paymentRows, parties] = await Promise.all([
      partyLedgerService.listPayments(companyId),
      partyService.listParties(companyId),
    ]);
    setPayments(paymentRows);
    setPartyNames(Object.fromEntries(parties.map((p) => [p.id, p.name])));
    partyLedgerService.getCompanyBalanceOverview(companyId).then(setOverview);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visiblePayments = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return payments;
    return payments.filter((item) => {
      const partyName = resolvePartyName(partyNames, item.partyId).toLowerCase();
      return partyName.includes(query) || (item.notes ?? '').toLowerCase().includes(query);
    });
  }, [payments, partyNames, search]);

  return (
    <Screen scroll={false}>
      {overview ? (
        <Pressable onPress={() => navigation.navigate('PartyReport')}>
          <Card style={styles.overviewCard}>
            <View style={styles.overviewRow}>
              <View style={styles.overviewStat}>
                <Text style={[styles.overviewValue, { color: colors.success }]}>{formatCurrency(overview.totalReceivable)}</Text>
                <Text style={styles.overviewLabel}>Receivables</Text>
              </View>
              <View style={styles.overviewStat}>
                <Text style={[styles.overviewValue, { color: colors.danger }]}>{formatCurrency(overview.totalPayable)}</Text>
                <Text style={styles.overviewLabel}>Payables</Text>
              </View>
            </View>
          </Card>
        </Pressable>
      ) : null}

      <Input placeholder="Search party or notes" value={search} onChangeText={setSearch} />
      <FlatList
        data={visiblePayments}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Pressable
            style={[styles.row, item.status === 'VOID' && styles.rowVoided]}
            onPress={() => navigation.navigate('PaymentDetail', { paymentId: item.id })}
          >
            <View style={styles.rowText}>
              <View style={styles.rowTitleLine}>
                <Text style={typography.body}>{resolvePartyName(partyNames, item.partyId)}</Text>
                {item.status === 'VOID' ? <StatusBadge label="VOID" tone="danger" /> : null}
              </View>
              <Text style={styles.rowSubtitle}>
                {item.paymentMethod.charAt(0).toUpperCase() + item.paymentMethod.slice(1)} · {item.paymentDate.toLocaleDateString()}
              </Text>
              {item.notes ? <Text style={styles.rowSubtitle}>{item.notes}</Text> : null}
            </View>
            <Text
              style={[
                styles.amount,
                { color: item.status === 'VOID' ? colors.textMuted : item.paymentType === 'in' ? colors.success : colors.danger },
              ]}
            >
              {item.paymentType === 'in' ? '+' : '-'}
              {formatCurrency(item.amount)}
            </Text>
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="swap-horizontal-outline"
            title="No Payments Yet"
            description="Record a payment from a party's ledger to see it here."
            actionLabel="Go to Parties"
            onAction={() => navigation.navigate('Parties')}
          />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  overviewCard: { marginBottom: spacing.md },
  overviewRow: { flexDirection: 'row', gap: spacing.md },
  overviewStat: { flex: 1 },
  overviewValue: { ...typography.cardValue },
  overviewLabel: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  listContent: { paddingBottom: spacing.md },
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
  rowVoided: { opacity: 0.6 },
  rowText: { flex: 1 },
  rowTitleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  amount: { ...typography.body, fontWeight: '700' },
});

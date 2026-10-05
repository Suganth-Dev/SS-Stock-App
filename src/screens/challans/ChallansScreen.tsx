import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { EmptyState } from '../../components/EmptyState';
import { StatusBadge } from '../../components/StatusBadge';
import { deliveryChallanService } from '../../services/deliveryChallanService';
import { partyService } from '../../services/partyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { DeliveryChallan } from '../../db/repositories/deliveryChallanRepository';

interface ChallanRow extends DeliveryChallan {
  partyName: string;
}

export function ChallansScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [challans, setChallans] = useState<ChallanRow[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const rows = await deliveryChallanService.listChallans(companyId);
    const withNames = await Promise.all(
      rows.map(async (row) => {
        if (row.partyId == null) return { ...row, partyName: 'No Party' };
        const party = await partyService.getParty(row.partyId);
        return { ...row, partyName: party?.name ?? 'Unknown Party' };
      }),
    );
    setChallans(withNames);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visibleChallans = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return challans;
    return challans.filter(
      (item) => item.challanNumber.toLowerCase().includes(query) || item.partyName.toLowerCase().includes(query),
    );
  }, [challans, search]);

  return (
    <Screen scroll={false}>
      <Input placeholder="Search challan number or party" value={search} onChangeText={setSearch} />
      <FlatList
        data={visibleChallans}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Pressable
            style={[styles.row, item.status === 'VOID' && styles.rowVoid]}
            onPress={() => navigation.navigate('ChallanDetail', { challanId: item.id })}
          >
            <View style={styles.rowText}>
              <Text style={typography.body}>{item.challanNumber}</Text>
              <Text style={styles.rowSubtitle}>
                {item.partyName} · {item.challanDate.toLocaleDateString()}
              </Text>
            </View>
            {item.status === 'VOID' ? <StatusBadge label="VOID" tone="danger" /> : null}
          </Pressable>
        )}
        ListEmptyComponent={
          challans.length === 0 ? (
            <EmptyState
              icon="document-outline"
              title="No Delivery Challans Yet"
              description="Create a challan to send goods out without a sale."
              actionLabel="+ Add Delivery Challan"
              onAction={() => navigation.navigate('AddChallan')}
            />
          ) : (
            <Text style={styles.noMatch}>No challans match your search.</Text>
          )
        }
        ListFooterComponent={
          challans.length > 0 ? (
            <Button label="Add Delivery Challan" onPress={() => navigation.navigate('AddChallan')} style={styles.addButton} />
          ) : null
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  noMatch: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
  addButton: { marginTop: spacing.md },
});

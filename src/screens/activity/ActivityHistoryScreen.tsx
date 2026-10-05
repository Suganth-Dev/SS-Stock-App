import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Input } from '../../components/Input';
import { activityService } from '../../services/activityService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { ActivityLog } from '../../db/repositories/activityRepository';

const ENTITY_LABELS: Record<ActivityLog['entityType'], string> = {
  item: 'Item',
  sale: 'Sale',
  purchase: 'Purchase',
  party: 'Party',
  stock: 'Stock',
  delivery_challan: 'Delivery Challan',
};

export function ActivityHistoryScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const rows = await activityService.listForCompany(companyId);
    setLogs(rows);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const visibleLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return logs;
    return logs.filter((log) => (log.description ?? '').toLowerCase().includes(query));
  }, [logs, search]);

  return (
    <Screen scroll={false}>
      <Input placeholder="Search activity" value={search} onChangeText={setSearch} />
      <FlatList
        data={visibleLogs}
        keyExtractor={(log) => String(log.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item: log }) => (
          <View style={styles.entryRow}>
            <View style={styles.entryHeader}>
              <Text style={styles.entityBadge}>{ENTITY_LABELS[log.entityType]}</Text>
              <Text style={styles.entryDate}>{log.createdAt.toLocaleString()}</Text>
            </View>
            <Text style={typography.body}>{log.description}</Text>
            {log.fieldChanged && log.oldValue != null && log.newValue != null ? (
              <Text style={styles.entryDiff}>
                {log.oldValue} → {log.newValue}
              </Text>
            ) : null}
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No activity recorded yet.</Text>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: spacing.md },
  entryRow: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  entityBadge: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '700',
    backgroundColor: `${colors.primary}1A`,
    borderRadius: radius.full,
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
  },
  entryDiff: { ...typography.body, color: colors.primary, fontWeight: '600', marginTop: 4 },
  entryDate: { ...typography.caption, color: colors.textSecondary },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
});

import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { stockService } from '../../services/stockService';
import { itemService } from '../../services/itemService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { StockMovement } from '../../db/repositories/stockRepository';

interface ReturnRow extends StockMovement {
  itemName: string;
}

function formatQuantity(value: number): string {
  return value % 1 === 0 ? String(value) : value.toFixed(2);
}

export function PurchaseReturnsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [returns, setReturns] = useState<ReturnRow[]>([]);

  const load = useCallback(async () => {
    const rows = await stockService.listPurchaseReturns(companyId);
    const withNames = await Promise.all(
      rows.map(async (row) => {
        const item = await itemService.getItem(row.itemId);
        return { ...row, itemName: item?.name ?? 'Unknown item' };
      }),
    );
    setReturns(withNames);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen scroll={false}>
      <FlatList
        data={returns}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => {
              if (item.referenceId != null) {
                navigation.navigate('PurchaseDetail', { purchaseId: item.referenceId });
              }
            }}
          >
            <View style={styles.rowText}>
              <Text style={typography.body}>{item.itemName}</Text>
              <Text style={styles.rowSubtitle}>{item.createdAt.toLocaleDateString()}</Text>
              {item.reason ? <Text style={styles.rowReason}>{item.reason}</Text> : null}
            </View>
            <Text style={styles.quantity}>{formatQuantity(item.quantity)}</Text>
          </Pressable>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No purchase returns yet.</Text>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  rowText: { flex: 1 },
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  rowReason: { ...typography.caption, color: colors.textMuted, marginTop: 2, fontStyle: 'italic' },
  quantity: { ...typography.body, fontWeight: '700', color: colors.danger },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
});

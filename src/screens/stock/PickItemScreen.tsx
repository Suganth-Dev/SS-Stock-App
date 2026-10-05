import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Input } from '../../components/Input';
import { EmptyState } from '../../components/EmptyState';
import { stockService, type ItemWithStock } from '../../services/stockService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'PickItem'>;

export function PickItemScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const route = useRoute<Props['route']>();
  const { mode } = route.params;
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [items, setItems] = useState<ItemWithStock[]>([]);
  const [search, setSearch] = useState('');

  const load = useCallback(() => {
    stockService.listItemsWithStock(companyId, { search: search.trim() || undefined }).then(setItems);
  }, [companyId, search]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handlePick = (item: ItemWithStock) => {
    if (mode === 'transfer') {
      (navigation as any).navigate('Items', { screen: 'ItemDetail', params: { itemId: item.id, openTransfer: true } });
      return;
    }
    Alert.alert('Stock Adjustment', `Adjust stock for ${item.name}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Stock In', onPress: () => (navigation as any).navigate('Stock', { screen: 'StockIn', params: { itemId: item.id } }) },
      { text: 'Stock Out', onPress: () => (navigation as any).navigate('Stock', { screen: 'StockOut', params: { itemId: item.id } }) },
    ]);
  };

  return (
    <Screen scroll={false}>
      <Input placeholder="Search item name or barcode" value={search} onChangeText={setSearch} />
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => handlePick(item)}>
            <View style={styles.rowText}>
              <Text style={typography.body}>{item.name}</Text>
              <Text style={styles.rowSubtitle}>
                {item.currentStock} in stock{item.location ? ` · ${item.location}` : ''}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState
            icon="cube-outline"
            title="No Items Yet"
            description="Add your first item before adjusting or transferring stock."
            actionLabel="+ Add Item"
            onAction={() => (navigation as any).navigate('Items', { screen: 'AddItem' })}
          />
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
  rowText: { flex: 1 },
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

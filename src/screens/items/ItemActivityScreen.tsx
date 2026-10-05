import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { itemService } from '../../services/itemService';
import { activityService } from '../../services/activityService';
import type { ActivityLog } from '../../db/repositories/activityRepository';
import { colors, radius, spacing, typography } from '../../theme';
import type { ItemsStackParamList } from '../../navigation/ItemsStack';

type Props = NativeStackScreenProps<ItemsStackParamList, 'ItemActivity'>;

export function ItemActivityScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<ItemsStackParamList>>();
  const { itemId } = route.params;

  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const load = useCallback(async () => {
    const item = await itemService.getItem(itemId);
    if (item) {
      navigation.setOptions({ title: `${item.name} — Activity` });
    }
    const rows = await activityService.listForItem(itemId);
    setLogs(rows);
  }, [itemId, navigation]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <Screen scroll={false}>
      <FlatList
        data={logs}
        keyExtractor={(log) => String(log.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item: log }) => (
          <View style={styles.entryRow}>
            <Text style={typography.body}>{log.description}</Text>
            {log.fieldChanged && log.oldValue != null && log.newValue != null ? (
              <Text style={styles.entryDiff}>
                {log.oldValue} → {log.newValue}
              </Text>
            ) : null}
            <Text style={styles.entryDate}>{log.createdAt.toLocaleString()}</Text>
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
  entryDiff: { ...typography.body, color: colors.primary, fontWeight: '600', marginTop: 4 },
  entryDate: { ...typography.caption, color: colors.textSecondary, marginTop: 4 },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
});

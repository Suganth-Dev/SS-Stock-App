import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { notificationService } from '../../services/notificationService';
import { useCompanyStore } from '../../store/companyStore';
import { useNotificationStore } from '../../store/notificationStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { Notification } from '../../db/repositories/notificationRepository';

function formatRelativeTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

export function NotificationsScreen() {
  // Untyped: jumps across navigators into the Items tab's nested stack, which
  // React Navigation's per-navigator typing doesn't model cleanly (see Dashboard).
  const navigation = useNavigation<any>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const load = useCallback(() => {
    notificationService.listByCompany(companyId).then(setNotifications);
    notificationService.countUnread(companyId).then(setUnreadCount);
  }, [companyId, setUnreadCount]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handlePress = async (item: Notification) => {
    if (!item.isRead) {
      await notificationService.markRead(item.id);
      load();
    }
    if (item.itemId != null) {
      navigation.navigate('Items', { screen: 'ItemDetail', params: { itemId: item.itemId } });
    }
  };

  const handleMarkAllRead = async () => {
    await notificationService.markAllRead(companyId);
    load();
  };

  const hasUnread = notifications.some((n) => !n.isRead);

  return (
    <Screen scroll={false}>
      <FlatList
        data={notifications}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          hasUnread ? <Button label="Mark All Read" variant="ghost" onPress={handleMarkAllRead} style={styles.markAllButton} /> : null
        }
        renderItem={({ item }) => (
          <Pressable style={[styles.row, !item.isRead && styles.rowUnread]} onPress={() => handlePress(item)}>
            <View style={[styles.icon, { backgroundColor: item.type === 'OUT_OF_STOCK' ? colors.dangerLight : colors.warningLight }]}>
              <Text>{item.type === 'OUT_OF_STOCK' ? '🚨' : '🔔'}</Text>
            </View>
            <View style={styles.rowText}>
              <Text style={typography.body}>{item.title}</Text>
              <Text style={styles.message}>{item.message}</Text>
              <Text style={styles.time}>{formatRelativeTime(item.createdAt)}</Text>
            </View>
            {!item.isRead ? <View style={styles.unreadDot} /> : null}
          </Pressable>
        )}
        ListEmptyComponent={
          <EmptyState icon="notifications-outline" title="No Notifications" description="Low stock and out-of-stock alerts will appear here." />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: spacing.xxl },
  markAllButton: { marginBottom: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  rowUnread: { borderColor: colors.primary },
  icon: { width: 36, height: 36, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1 },
  message: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  time: { ...typography.caption, color: colors.textMuted, marginTop: 4 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 4 },
});

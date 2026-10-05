import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

type SettingsMenuScreen =
  | 'InvoiceSettings'
  | 'GstSettings'
  | 'PaymentSettings'
  | 'PrinterSettings'
  | 'NotificationSettings'
  | 'Notifications'
  | 'Security'
  | 'ActivityHistory'
  | 'SeedData';

interface SettingsMenuItem {
  label: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  screen: SettingsMenuScreen;
}

const menuItems: SettingsMenuItem[] = [
  {
    label: 'Invoice Settings',
    description: 'Numbering, GST/HSN/MRP, signature, footer',
    icon: 'document-text-outline',
    screen: 'InvoiceSettings',
  },
  {
    label: 'GST Settings',
    description: 'GST number and default GST rate for new items',
    icon: 'receipt-outline',
    screen: 'GstSettings',
  },
  {
    label: 'Payment Settings',
    description: 'Cash, bank and UPI opening balances',
    icon: 'wallet-outline',
    screen: 'PaymentSettings',
  },
  {
    label: 'Bluetooth Printer',
    description: 'Pair a thermal receipt printer',
    icon: 'print-outline',
    screen: 'PrinterSettings',
  },
  {
    label: 'Stock Alerts',
    description: 'Low/out of stock alert thresholds, sound & vibration',
    icon: 'notifications-outline',
    screen: 'NotificationSettings',
  },
  {
    label: 'Notifications',
    description: 'View past low stock and out of stock alerts',
    icon: 'mail-unread-outline',
    screen: 'Notifications',
  },
  {
    label: 'Security',
    description: 'App Lock (PIN) and other security options',
    icon: 'lock-closed-outline',
    screen: 'Security',
  },
  {
    label: 'Activity History',
    description: 'A full audit trail across every business record',
    icon: 'time-outline',
    screen: 'ActivityHistory',
  },
  {
    label: 'Seed Demo Data',
    description: 'Add sample items, parties, sales & purchases for testing',
    icon: 'flask-outline',
    screen: 'SeedData',
  },
];

export function SettingsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();

  return (
    <Screen scroll={false}>
      <FlatList
        data={menuItems}
        keyExtractor={(item) => item.screen}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            onPress={() => navigation.navigate(item.screen)}
          >
            <Ionicons name={item.icon} size={20} color={colors.primary} />
            <View style={styles.rowText}>
              <Text style={typography.body}>{item.label}</Text>
              <Text style={styles.description}>{item.description}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  rowPressed: { opacity: 0.7 },
  rowText: { flex: 1 },
  description: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

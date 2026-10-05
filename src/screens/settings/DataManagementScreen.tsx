import React from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

interface MenuItem {
  label: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  screen: 'ExportData' | 'ImportData' | 'Backup' | 'CloudBackup';
}

const menuItems: MenuItem[] = [
  {
    label: 'Export Data',
    description: 'Download raw Items, Parties, Sales, Purchases, Payments or Stock Movements',
    icon: 'download-outline',
    screen: 'ExportData',
  },
  {
    label: 'Import Data',
    description: 'Bring in Items, Customers or Suppliers from Excel or CSV',
    icon: 'cloud-upload-outline',
    screen: 'ImportData',
  },
  {
    label: 'Backup & Restore',
    description: 'Save or restore all data as a single file',
    icon: 'save-outline',
    screen: 'Backup',
  },
  {
    label: 'Cloud Backup',
    description: 'Automatically back up to your Google Drive',
    icon: 'cloud-outline',
    screen: 'CloudBackup',
  },
];

export function DataManagementScreen() {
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

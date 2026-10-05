import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { categoryService } from '../../services/categoryService';
import { itemService } from '../../services/itemService';
import { partyService } from '../../services/partyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';

interface ChecklistItem {
  key: 'category' | 'item' | 'party';
  label: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  screen: string;
}

const ITEMS: ChecklistItem[] = [
  { key: 'category', label: 'Add a category', description: 'Group your items, e.g. Smartphones, Accessories', icon: 'folder-outline', screen: 'Categories' },
  { key: 'item', label: 'Add your first item', description: 'Purchase price, selling price and opening stock', icon: 'cube-outline', screen: 'AddItem' },
  { key: 'party', label: 'Add a customer or supplier', description: 'So you can bill or purchase against them', icon: 'people-outline', screen: 'AddParty' },
];

export function SetupChecklistScreen({ onDone }: { onDone: () => void }) {
  const navigation = useNavigation<any>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [done, setDone] = useState({ category: false, item: false, party: false });

  const refresh = useCallback(() => {
    Promise.all([
      categoryService.listCategories(companyId),
      itemService.listItems(companyId),
      partyService.listParties(companyId),
    ]).then(([categories, items, parties]) => {
      setDone({ category: categories.length > 0, item: items.length > 0, party: parties.length > 0 });
    });
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return (
    <Screen scroll={false}>
      <Text style={styles.title}>You're all set up.</Text>
      <Text style={styles.subtitle}>A few optional steps to get moving faster — skip anything you'd rather do later.</Text>

      <View style={styles.list}>
        {ITEMS.map((item) => {
          const isDone = done[item.key];
          return (
            <Pressable
              key={item.key}
              style={styles.row}
              onPress={() => navigation.navigate(item.screen, item.screen === 'Categories' ? undefined : { onboarding: true })}
            >
              <Ionicons
                name={isDone ? 'checkmark-circle' : item.icon}
                size={22}
                color={isDone ? colors.success : colors.primary}
              />
              <View style={styles.rowText}>
                <Text style={typography.body}>{item.label}</Text>
                <Text style={styles.rowSubtitle}>{item.description}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          );
        })}
      </View>

      <View style={styles.footer}>
        <Button label="Done" onPress={onDone} style={styles.doneButton} />
        <Pressable onPress={onDone}>
          <Text style={styles.skipText}>Skip, I'll do this later</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.h2 },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs, marginBottom: spacing.lg },
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  rowText: { flex: 1 },
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  footer: { marginTop: spacing.xl, alignItems: 'center' },
  doneButton: { alignSelf: 'stretch' },
  skipText: { ...typography.body, color: colors.textSecondary, marginTop: spacing.md, textDecorationLine: 'underline' },
});

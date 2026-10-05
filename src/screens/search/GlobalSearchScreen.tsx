import React, { useCallback, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Input } from '../../components/Input';
import { globalSearchService, type SearchResultRow } from '../../services/globalSearchService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

type SectionKey = 'items' | 'parties' | 'sales' | 'purchases' | 'categories';

const SECTION_META: Record<SectionKey, { title: string; icon: keyof typeof Ionicons.glyphMap }> = {
  items: { title: 'Items', icon: 'cube-outline' },
  parties: { title: 'Parties', icon: 'people-outline' },
  sales: { title: 'Sales', icon: 'receipt-outline' },
  purchases: { title: 'Purchases', icon: 'cart-outline' },
  categories: { title: 'Categories', icon: 'folder-outline' },
};

export function GlobalSearchScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [query, setQuery] = useState('');
  const [searched, setSearched] = useState(false);
  const [sections, setSections] = useState<{ key: SectionKey; data: SearchResultRow[] }[]>([]);

  const runSearch = useCallback(
    async (text: string) => {
      setQuery(text);
      if (!text.trim()) {
        setSearched(false);
        setSections([]);
        return;
      }
      const results = await globalSearchService.search(companyId, text);
      const next: { key: SectionKey; data: SearchResultRow[] }[] = (
        ['items', 'parties', 'sales', 'purchases', 'categories'] as SectionKey[]
      )
        .map((key) => ({ key, data: results[key] }))
        .filter((section) => section.data.length > 0);
      setSections(next);
      setSearched(true);
    },
    [companyId],
  );

  const openResult = (key: SectionKey, row: SearchResultRow) => {
    switch (key) {
      case 'items':
        (navigation as any).navigate('Items', { screen: 'ItemDetail', params: { itemId: row.id } });
        return;
      case 'parties':
        navigation.navigate('PartyDetail', { partyId: row.id });
        return;
      case 'sales':
        (navigation as any).navigate('Sales', { screen: 'SaleDetail', params: { saleId: row.id } });
        return;
      case 'purchases':
        navigation.navigate('PurchaseDetail', { purchaseId: row.id });
        return;
      case 'categories':
        navigation.navigate('Categories');
        return;
    }
  };

  const totalResults = sections.reduce((sum, section) => sum + section.data.length, 0);

  return (
    <Screen scroll={false}>
      <Input
        placeholder="Search items, parties, sales, purchases…"
        value={query}
        onChangeText={runSearch}
        autoFocus
        style={styles.input}
      />

      {!searched ? (
        <Text style={styles.hint}>Search across every item, party, sale, purchase and category in this business.</Text>
      ) : totalResults === 0 ? (
        <Text style={styles.hint}>No results found for "{query}".</Text>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(row, index) => `${row.id}-${index}`}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Ionicons name={SECTION_META[section.key].icon} size={16} color={colors.primary} />
              <Text style={styles.sectionTitle}>{SECTION_META[section.key].title}</Text>
            </View>
          )}
          renderSectionFooter={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item, section }) => (
            <Pressable style={styles.row} onPress={() => openResult(section.key as SectionKey, item)}>
              <View style={styles.rowText}>
                <Text style={typography.body} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.rowSubtitle} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { marginBottom: 0 },
  hint: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xxl, paddingHorizontal: spacing.lg },
  listContent: { paddingBottom: spacing.xxl },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  sectionTitle: { ...typography.label, color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  rowText: { flex: 1 },
  rowSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

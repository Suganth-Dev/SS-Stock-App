import React, { useCallback, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

type Nav = NativeStackNavigationProp<MoreStackParamList>;

interface MenuItem {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: (navigation: Nav) => void;
}

interface MenuSection {
  title: string;
  data: MenuItem[];
}

function buildSections(companyId: number | null): MenuSection[] {
  return [
    {
      title: 'Business',
      data: [
        { label: 'Businesses', icon: 'business-outline', onPress: (nav) => nav.navigate('Companies') },
        {
          label: 'Business Profile',
          icon: 'person-circle-outline',
          onPress: (nav) => companyId != null && nav.navigate('EditCompany', { companyId }),
        },
      ],
    },
    {
      title: 'Parties',
      data: [
        { label: 'Customers', icon: 'people-outline', onPress: (nav) => nav.navigate('Parties', { initialFilter: 'customer' }) },
        { label: 'Suppliers', icon: 'people-outline', onPress: (nav) => nav.navigate('Parties', { initialFilter: 'supplier' }) },
        { label: 'Transporters', icon: 'car-outline', onPress: (nav) => nav.navigate('Parties', { initialFilter: 'transporter' }) },
        { label: 'Party Ledger', icon: 'book-outline', onPress: (nav) => nav.navigate('Parties') },
      ],
    },
    {
      title: 'Inventory',
      data: [
        { label: 'Categories', icon: 'folder-outline', onPress: (nav) => nav.navigate('Categories') },
        { label: 'Units', icon: 'cube-outline', onPress: (nav) => nav.navigate('Units') },
        {
          label: 'Stock Adjustment',
          icon: 'options-outline',
          onPress: (nav) => nav.navigate('PickItem', { mode: 'adjustment' }),
        },
        {
          label: 'Stock Transfer',
          icon: 'swap-horizontal-outline',
          onPress: (nav) => nav.navigate('PickItem', { mode: 'transfer' }),
        },
        {
          label: 'Stock History',
          icon: 'time-outline',
          onPress: (nav) => (nav as any).navigate('Stock', { screen: 'StockList' }),
        },
      ],
    },
    {
      title: 'Transactions',
      data: [
        { label: 'Sales', icon: 'receipt-outline', onPress: (nav) => (nav as any).navigate('Sales', { screen: 'SalesList' }) },
        { label: 'Purchases', icon: 'cart-outline', onPress: (nav) => nav.navigate('Purchases') },
        {
          label: 'Sales Returns',
          icon: 'arrow-undo-outline',
          onPress: (nav) => (nav as any).navigate('Sales', { screen: 'SalesReturns' }),
        },
        { label: 'Purchase Returns', icon: 'arrow-undo-outline', onPress: (nav) => nav.navigate('PurchaseReturns') },
        { label: 'Payments', icon: 'swap-horizontal-outline', onPress: (nav) => nav.navigate('Payments') },
        { label: 'Expenses', icon: 'wallet-outline', onPress: (nav) => nav.navigate('Expenses') },
        { label: 'Delivery Challans', icon: 'document-outline', onPress: (nav) => nav.navigate('Challans') },
      ],
    },
    {
      title: 'Reports',
      data: [{ label: 'Reports', icon: 'bar-chart-outline', onPress: (nav) => nav.navigate('Reports') }],
    },
    {
      title: 'Data Management',
      data: [{ label: 'Data Management', icon: 'server-outline', onPress: (nav) => nav.navigate('DataManagement') }],
    },
    {
      title: 'Settings',
      data: [{ label: 'Settings', icon: 'settings-outline', onPress: (nav) => nav.navigate('Settings') }],
    },
    {
      title: 'App',
      data: [
        { label: 'About', icon: 'information-circle-outline', onPress: (nav) => nav.navigate('About') },
        { label: 'Help', icon: 'help-circle-outline', onPress: (nav) => nav.navigate('About') },
      ],
    },
  ];
}

export function MoreMenuScreen() {
  const navigation = useNavigation<Nav>();
  const companyId = useCompanyStore((s) => s.activeCompanyId);
  const sections = buildSections(companyId);
  const [businessName, setBusinessName] = useState<string | undefined>();

  useFocusEffect(
    useCallback(() => {
      if (companyId == null) return;
      companyService.getCompany(companyId).then((company) => setBusinessName(company?.name));
    }, [companyId]),
  );

  return (
    <Screen scroll={false}>
      {businessName ? <Text style={styles.businessName}>{businessName}</Text> : null}
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.label}
        stickySectionHeadersEnabled={false}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderSectionHeader={({ section }) => <Text style={styles.sectionHeader}>{section.title.toUpperCase()}</Text>}
        renderSectionFooter={() => <View style={{ height: spacing.md }} />}
        renderItem={({ item }) => (
          <Pressable style={({ pressed }) => [styles.row, pressed && styles.rowPressed]} onPress={() => item.onPress(navigation)}>
            <Ionicons name={item.icon} size={20} color={colors.primary} />
            <Text style={styles.label}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  businessName: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.sm },
  listContent: { paddingBottom: spacing.xxl },
  sectionHeader: {
    ...typography.caption,
    color: colors.textSecondary,
    fontWeight: '700',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    letterSpacing: 0.5,
  },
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
  label: {
    ...typography.body,
    flex: 1,
    color: colors.textPrimary,
  },
});

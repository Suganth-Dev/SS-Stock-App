import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { Company } from '../../db/repositories/companyRepository';
import type { MoreStackParamList } from '../../navigation/MoreStack';

export function CompaniesScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const activeCompanyId = useCompanyStore((s) => s.activeCompanyId);
  const setActiveCompanyId = useCompanyStore((s) => s.setActiveCompanyId);
  const [companies, setCompanies] = useState<Company[]>([]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      companyService.listCompanies().then((rows) => {
        if (!cancelled) setCompanies(rows);
      });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return (
    <Screen scroll={false}>
      <FlatList
        data={companies}
        keyExtractor={(item) => String(item.id)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderItem={({ item }) => {
          const isActive = item.id === activeCompanyId;
          return (
            <Pressable
              onPress={() => {
                if (isActive) return;
                setActiveCompanyId(item.id);
                // Jump back to the main app so the switch is immediately visible, instead of
                // leaving the user on this list wondering whether anything actually changed.
                (navigation as any).navigate('Home');
              }}
              style={[styles.row, isActive && styles.rowActive]}
            >
              <View style={{ flex: 1 }}>
                <Text style={typography.h3}>{item.name}</Text>
                {item.businessType ? <Text style={styles.subtitle}>{item.businessType}</Text> : null}
              </View>
              {isActive ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} style={styles.checkIcon} /> : null}
              <Pressable
                hitSlop={8}
                style={styles.editButton}
                onPress={() => navigation.navigate('EditCompany', { companyId: item.id })}
              >
                <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
              </Pressable>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="business-outline"
            title="No Businesses Yet"
            description="Add a business to start managing its items, sales and stock."
            actionLabel="+ Add Business"
            onAction={() => navigation.navigate('AddCompany')}
          />
        }
        ListFooterComponent={
          companies.length > 0 ? (
            <Button label="Add Business" onPress={() => navigation.navigate('AddCompany')} style={{ marginTop: spacing.md }} />
          ) : null
        }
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
    padding: spacing.lg,
  },
  rowActive: {
    borderColor: colors.primary,
    borderWidth: 2,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: 2,
  },
  checkIcon: {
    marginRight: spacing.sm,
  },
  editButton: {
    padding: spacing.xs,
  },
});

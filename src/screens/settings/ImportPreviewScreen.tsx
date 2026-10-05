import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { importService, type ImportRowStatus, type ItemImportRow, type PartyImportRow } from '../../services/importService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'ImportPreview'>;

interface PreviewRow {
  index: number;
  displayName: string;
  status: ImportRowStatus;
  errors: string[];
}

const STATUS_STYLE: Record<ImportRowStatus, { label: string; color: string; bg: string }> = {
  new: { label: 'New', color: colors.success, bg: colors.successLight },
  duplicate: { label: 'Duplicate', color: colors.warning, bg: colors.warningLight },
  invalid: { label: 'Invalid', color: colors.danger, bg: colors.dangerLight },
};

export function ImportPreviewScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const { entity, rows } = route.params;

  const previewRows = rows as PreviewRow[];

  const [selected, setSelected] = useState<Set<number>>(() => new Set(previewRows.filter((r) => r.status === 'new').map((r) => r.index)));
  const [submitting, setSubmitting] = useState(false);

  const counts = useMemo(
    () => ({
      new: previewRows.filter((r) => r.status === 'new').length,
      duplicate: previewRows.filter((r) => r.status === 'duplicate').length,
      invalid: previewRows.filter((r) => r.status === 'invalid').length,
    }),
    [previewRows],
  );

  const toggle = (index: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const selectAllNew = () => {
    setSelected(new Set(previewRows.filter((r) => r.status === 'new').map((r) => r.index)));
  };

  const handleImport = async () => {
    setSubmitting(true);
    try {
      const result =
        entity === 'items'
          ? await importService.commitItemRows(companyId, rows as ItemImportRow[], selected)
          : await importService.commitPartyRows(companyId, rows as PartyImportRow[], selected);
      navigation.replace('ImportResult', { result });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll={false}>
      <View style={styles.summaryRow}>
        <Text style={styles.summaryText}>
          {counts.new} new · {counts.duplicate} duplicate · {counts.invalid} invalid
        </Text>
        <Pressable onPress={selectAllNew}>
          <Text style={styles.selectAllText}>Select All New</Text>
        </Pressable>
      </View>

      <FlatList
        data={previewRows}
        keyExtractor={(row) => String(row.index)}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item: row }) => {
          const statusStyle = STATUS_STYLE[row.status];
          const isSelected = selected.has(row.index);
          return (
            <Pressable style={styles.row} onPress={() => toggle(row.index)}>
              <Ionicons name={isSelected ? 'checkbox' : 'square-outline'} size={22} color={isSelected ? colors.primary : colors.textMuted} />
              <View style={styles.rowText}>
                <Text style={typography.body}>{row.displayName}</Text>
                {row.errors.length > 0 ? <Text style={styles.errorText}>{row.errors.join(', ')}</Text> : null}
              </View>
              <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                <Text style={[styles.statusText, { color: statusStyle.color }]}>{statusStyle.label}</Text>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>No rows found in this file.</Text>}
      />

      <Button
        label={submitting ? 'Importing…' : `Import Selected (${selected.size})`}
        onPress={handleImport}
        loading={submitting}
        disabled={selected.size === 0}
        style={styles.importButton}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  summaryText: { ...typography.caption, color: colors.textSecondary },
  selectAllText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  listContent: { paddingBottom: spacing.md },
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
  errorText: { ...typography.caption, color: colors.danger, marginTop: 2 },
  statusBadge: { borderRadius: radius.full, paddingVertical: 2, paddingHorizontal: spacing.sm },
  statusText: { ...typography.caption, fontWeight: '700' },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
  importButton: { marginTop: spacing.md },
});

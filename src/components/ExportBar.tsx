import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { colors, radius, spacing, typography } from '../theme';

interface ExportActions {
  onDownload: () => Promise<void>;
  onShare: () => Promise<void>;
}

interface ExportBarProps {
  excel: ExportActions;
  pdf?: ExportActions;
  csv?: ExportActions;
}

type Format = 'excel' | 'pdf' | 'csv';

export function ExportBar({ excel, pdf, csv }: ExportBarProps) {
  const [format, setFormat] = useState<Format>('excel');
  const [busy, setBusy] = useState(false);
  const active = format === 'excel' ? excel : format === 'pdf' ? pdf ?? excel : csv ?? excel;

  const withBusy = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (e) {
      Alert.alert('Something went wrong', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.formatRow}>
        <FormatChip label="Excel" active={format === 'excel'} onPress={() => setFormat('excel')} />
        {pdf ? <FormatChip label="PDF" active={format === 'pdf'} onPress={() => setFormat('pdf')} /> : null}
        {csv ? <FormatChip label="CSV" active={format === 'csv'} onPress={() => setFormat('csv')} /> : null}
      </View>
      <View style={styles.row}>
        <Pressable style={styles.button} onPress={() => withBusy(active.onDownload)} disabled={busy}>
          <Ionicons name="download-outline" size={18} color={busy ? colors.textMuted : colors.primary} />
          <Text style={[styles.buttonText, busy && styles.buttonTextDisabled]}>Download</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={() => withBusy(active.onShare)} disabled={busy}>
          <Ionicons name="share-social-outline" size={18} color={busy ? colors.textMuted : colors.primary} />
          <Text style={[styles.buttonText, busy && styles.buttonTextDisabled]}>Share</Text>
        </Pressable>
      </View>
    </View>
  );
}

function FormatChip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.formatChip, active && styles.formatChipActive]} onPress={onPress}>
      <Text style={[styles.formatChipText, active && styles.formatChipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  formatRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm },
  formatChip: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.xs,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  formatChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  formatChipText: { ...typography.body, color: colors.textPrimary },
  formatChipTextActive: { color: '#fff' },
  row: { flexDirection: 'row', gap: spacing.md },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  buttonText: { ...typography.label, color: colors.primary },
  buttonTextDisabled: { color: colors.textMuted },
});

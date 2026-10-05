import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { importService, type ImportEntity } from '../../services/importService';
import { exportService } from '../../services/exportService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

const ENTITIES: { key: ImportEntity; label: string; description: string }[] = [
  { key: 'items', label: 'Items', description: 'Name, category, prices, unit, opening stock and more' },
  { key: 'customers', label: 'Customers', description: 'Name, mobile, address, opening balance' },
  { key: 'suppliers', label: 'Suppliers', description: 'Name, mobile, address, opening balance' },
];

export function ImportDataScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [entity, setEntity] = useState<ImportEntity>('items');
  const [busy, setBusy] = useState(false);

  const handleDownloadTemplate = async () => {
    const workbook = entity === 'items' ? importService.buildItemTemplateWorkbook() : importService.buildPartyTemplateWorkbook();
    const filename = entity === 'items' ? 'Item_Import_Template' : entity === 'customers' ? 'Customer_Import_Template' : 'Supplier_Import_Template';
    await exportService.shareExcel(workbook, filename);
  };

  const handlePickFile = async () => {
    setBusy(true);
    try {
      const uri = await importService.pickFile();
      if (!uri) return;
      const rawRows = await importService.parseFile(uri);
      if (rawRows.length === 0) {
        Alert.alert('No rows found', 'This file has no data rows below the header.');
        return;
      }
      if (entity === 'items') {
        const rows = await importService.validateItemRows(rawRows, companyId);
        navigation.navigate('ImportPreview', { entity, rows });
      } else {
        const rows = await importService.validatePartyRows(rawRows, companyId, entity === 'customers' ? 'customer' : 'supplier');
        navigation.navigate('ImportPreview', { entity, rows });
      }
    } catch (e) {
      Alert.alert('Could not read file', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={styles.hint}>Bring in Items, Customers or Suppliers from an Excel or CSV file.</Text>

      <View style={styles.chipRow}>
        {ENTITIES.map((e) => (
          <Pressable key={e.key} style={[styles.chip, entity === e.key && styles.chipActive]} onPress={() => setEntity(e.key)}>
            <Text style={[styles.chipText, entity === e.key && styles.chipTextActive]}>{e.label}</Text>
          </Pressable>
        ))}
      </View>

      <Card style={styles.card}>
        <Text style={typography.h3}>1. Download Template</Text>
        <Text style={styles.cardHint}>{ENTITIES.find((e) => e.key === entity)!.description}</Text>
        <Button label="Download Template" variant="secondary" onPress={handleDownloadTemplate} style={styles.button} />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>2. Import File</Text>
        <Text style={styles.cardHint}>Fill in the template, then choose it here. You'll see a preview before anything is saved.</Text>
        <Button label={busy ? 'Reading…' : 'Choose File'} onPress={handlePickFile} loading={busy} style={styles.button} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.body, color: colors.textPrimary },
  chipTextActive: { color: '#fff' },
  card: { marginBottom: spacing.lg },
  cardHint: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs, marginBottom: spacing.md },
  button: { marginTop: spacing.xs },
});

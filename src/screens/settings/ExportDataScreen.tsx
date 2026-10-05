import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '../../components/Screen';
import { ExportBar } from '../../components/ExportBar';
import { dataExportService } from '../../services/dataExportService';
import { exportService } from '../../services/exportService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type * as XLSX from 'xlsx';

type Entity = 'items' | 'customers' | 'suppliers' | 'sales' | 'purchases' | 'payments' | 'stockMovements';

const ENTITIES: { key: Entity; label: string }[] = [
  { key: 'items', label: 'Items' },
  { key: 'customers', label: 'Customers' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'sales', label: 'Sales' },
  { key: 'purchases', label: 'Purchases' },
  { key: 'payments', label: 'Payments' },
  { key: 'stockMovements', label: 'Stock Movements' },
];

export function ExportDataScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [entity, setEntity] = useState<Entity>('items');

  const buildWorkbook = (key: Entity): Promise<XLSX.WorkBook> => {
    switch (key) {
      case 'items':
        return dataExportService.buildItemsWorkbook(companyId);
      case 'customers':
        return dataExportService.buildPartiesWorkbook(companyId, 'customer');
      case 'suppliers':
        return dataExportService.buildPartiesWorkbook(companyId, 'supplier');
      case 'sales':
        return dataExportService.buildSalesWorkbook(companyId);
      case 'purchases':
        return dataExportService.buildPurchasesWorkbook(companyId);
      case 'payments':
        return dataExportService.buildPaymentsWorkbook(companyId);
      case 'stockMovements':
        return dataExportService.buildStockMovementsWorkbook(companyId);
    }
  };

  const label = ENTITIES.find((e) => e.key === entity)!.label;

  return (
    <Screen>
      <Text style={styles.hint}>Export raw records for one entity at a time — no aggregation, just the full list as-is.</Text>

      <View style={styles.chipRow}>
        {ENTITIES.map((e) => (
          <Pressable
            key={e.key}
            style={[styles.chip, entity === e.key && styles.chipActive]}
            onPress={() => setEntity(e.key)}
          >
            <Text style={[styles.chipText, entity === e.key && styles.chipTextActive]}>{e.label}</Text>
          </Pressable>
        ))}
      </View>

      <ExportBar
        excel={{
          onDownload: async () => exportService.downloadExcel(await buildWorkbook(entity), label),
          onShare: async () => exportService.shareExcel(await buildWorkbook(entity), label),
        }}
        csv={{
          onDownload: async () => exportService.downloadCsv(await buildWorkbook(entity), label),
          onShare: async () => exportService.shareCsv(await buildWorkbook(entity), label),
        }}
      />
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
});

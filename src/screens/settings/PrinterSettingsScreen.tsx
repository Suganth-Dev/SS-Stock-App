import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { companyService } from '../../services/companyService';
import { printerService, type DiscoveredPrinter } from '../../services/printerService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';

export function PrinterSettingsScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [pairedPrinter, setPairedPrinter] = useState<{ id: string; name: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [devices, setDevices] = useState<DiscoveredPrinter[]>([]);
  const [error, setError] = useState<string | undefined>();
  const stopScanRef = useRef<(() => void) | null>(null);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((row) => {
      if (!row) return;
      setPairedPrinter(row.thermalPrinterId && row.thermalPrinterName ? { id: row.thermalPrinterId, name: row.thermalPrinterName } : null);
    });
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        stopScanRef.current?.();
      };
    }, [load]),
  );

  useEffect(() => () => stopScanRef.current?.(), []);

  const handleScan = async () => {
    setError(undefined);
    const granted = await printerService.requestPermissions();
    if (!granted) {
      setError('Bluetooth permission is required to find nearby printers.');
      return;
    }
    const bluetoothOn = await printerService.isBluetoothOn();
    if (!bluetoothOn) {
      setError('Turn on Bluetooth and try again.');
      return;
    }
    setDevices([]);
    setScanning(true);
    stopScanRef.current = printerService.scanForPrinters((printer) => {
      setDevices((prev) => (prev.some((d) => d.id === printer.id) ? prev : [...prev, printer]));
    }, 10000);
    setTimeout(() => setScanning(false), 10000);
  };

  const handleSelect = async (printer: DiscoveredPrinter) => {
    await companyService.setDefaultPrinter(companyId, printer);
    setPairedPrinter(printer);
    stopScanRef.current?.();
    setScanning(false);
  };

  const handleForget = async () => {
    await companyService.setDefaultPrinter(companyId, null);
    setPairedPrinter(null);
  };

  return (
    <Screen scroll={false}>
      <Card style={styles.card}>
        <Text style={typography.h3}>Paired Printer</Text>
        <View style={styles.spacer} />
        {pairedPrinter ? (
          <>
            <View style={styles.pairedRow}>
              <Ionicons name="print-outline" size={20} color={colors.primary} />
              <Text style={styles.pairedName}>{pairedPrinter.name}</Text>
            </View>
            <Button label="Forget Printer" variant="danger" onPress={handleForget} style={styles.spacer} />
          </>
        ) : (
          <Text style={styles.hint}>No printer paired yet. Scan below and tap a device to pair it.</Text>
        )}
      </Card>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button label={scanning ? 'Scanning…' : 'Scan for Printers'} onPress={handleScan} loading={scanning} style={styles.scanButton} />

      <FlatList
        style={styles.list}
        data={devices}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderItem={({ item }) => (
          <Pressable style={styles.deviceRow} onPress={() => handleSelect(item)}>
            <Ionicons name="bluetooth-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.deviceName}>{item.name}</Text>
            {pairedPrinter?.id === item.id ? <Ionicons name="checkmark-circle" size={18} color={colors.primary} /> : null}
          </Pressable>
        )}
        ListEmptyComponent={
          scanning ? (
            <View style={styles.scanningRow}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.hint}>Looking for nearby Bluetooth devices…</Text>
            </View>
          ) : (
            <Text style={styles.hint}>No devices found yet.</Text>
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.md },
  spacer: { marginTop: spacing.md },
  hint: { ...typography.body, color: colors.textSecondary },
  error: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  pairedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pairedName: { ...typography.body, fontWeight: '600', color: colors.textPrimary },
  scanButton: { marginBottom: spacing.md },
  list: { flex: 1 },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  deviceName: { ...typography.body, color: colors.textPrimary, flex: 1 },
  scanningRow: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl },
});

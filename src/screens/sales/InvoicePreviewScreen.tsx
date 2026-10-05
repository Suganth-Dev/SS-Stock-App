import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useRoute } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { invoiceService, type InvoiceData } from '../../services/invoiceService';
import { exportService } from '../../services/exportService';
import { companyService } from '../../services/companyService';
import { printerService } from '../../services/printerService';
import { buildEscPosReceipt } from '../../utils/escpos';
import { colors, radius, spacing, typography } from '../../theme';
import type { SalesStackParamList } from '../../navigation/SalesStack';

type Props = NativeStackScreenProps<SalesStackParamList, 'InvoicePreview'>;
type Mode = 'regular' | 'thermal';

export function InvoicePreviewScreen() {
  const route = useRoute<Props['route']>();
  const { saleId } = route.params;

  const [data, setData] = useState<InvoiceData | null>(null);
  const [mode, setMode] = useState<Mode>('regular');
  const [busy, setBusy] = useState(false);
  const [pairedPrinter, setPairedPrinter] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    invoiceService.getInvoiceData(saleId).then((invoiceData) => {
      setData(invoiceData);
      companyService.getCompany(invoiceData.companyId).then((company) => {
        if (company?.thermalPrinterId && company.thermalPrinterName) {
          setPairedPrinter({ id: company.thermalPrinterId, name: company.thermalPrinterName });
        }
      });
    });
  }, [saleId]);

  if (!data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const html = mode === 'regular' ? invoiceService.buildRegularHtml(data) : invoiceService.buildThermalHtml(data);
  const filename = `${data.companyName}_${data.invoiceNumber}`;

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

  const handleBluetoothPrint = async () => {
    if (!pairedPrinter) {
      Alert.alert('No printer paired', 'Pair a Bluetooth receipt printer first in Settings → Bluetooth Printer.');
      return;
    }
    const granted = await printerService.requestPermissions();
    if (!granted) {
      Alert.alert('Permission needed', 'Bluetooth permission is required to print.');
      return;
    }
    await withBusy(() => printerService.printBytes(pairedPrinter.id, buildEscPosReceipt(data)));
  };

  return (
    <View style={styles.container}>
      <View style={styles.modeRow}>
        <ModeButton label="Regular Preview" active={mode === 'regular'} onPress={() => setMode('regular')} />
        <ModeButton label="Thermal Preview" active={mode === 'thermal'} onPress={() => setMode('thermal')} />
      </View>

      <View style={[styles.previewWrap, mode === 'thermal' && styles.previewWrapThermal]}>
        <WebView originWhitelist={['*']} source={{ html }} style={styles.webview} />
      </View>

      <View style={styles.actionRow}>
        <ActionButton
          icon="download-outline"
          label="Download"
          disabled={busy}
          onPress={() => withBusy(() => exportService.downloadPdf(html, filename))}
        />
        <ActionButton
          icon="share-social-outline"
          label="Share"
          disabled={busy}
          onPress={() => withBusy(() => exportService.sharePdf(html, filename))}
        />
        <ActionButton
          icon="logo-whatsapp"
          label="WhatsApp"
          disabled={busy}
          onPress={() => withBusy(() => exportService.sharePdf(html, filename))}
        />
        <ActionButton
          icon="print-outline"
          label="Print"
          disabled={busy}
          onPress={() => withBusy(() => exportService.printPdf(html))}
        />
        {mode === 'thermal' ? (
          <ActionButton icon="bluetooth-outline" label="BT Print" disabled={busy} onPress={handleBluetoothPrint} />
        ) : null}
      </View>
    </View>
  );
}

function ModeButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.modeButton, active && styles.modeButtonActive]} onPress={onPress}>
      <Text style={[styles.modeButtonText, active && styles.modeButtonTextActive]}>{label}</Text>
    </Pressable>
  );
}

function ActionButton({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable style={styles.actionButton} onPress={onPress} disabled={disabled}>
      <Ionicons name={icon} size={22} color={disabled ? colors.textMuted : colors.primary} />
      <Text style={[styles.actionLabel, disabled && { color: colors.textMuted }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  modeRow: { flexDirection: 'row', gap: spacing.sm, padding: spacing.lg, paddingBottom: spacing.sm },
  modeButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  modeButtonActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  modeButtonText: { ...typography.label, color: colors.textPrimary },
  modeButtonTextActive: { color: '#fff' },
  previewWrap: {
    flex: 1,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewWrapThermal: {
    alignSelf: 'center',
    width: '70%',
  },
  webview: { flex: 1, backgroundColor: '#fff' },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  actionButton: { alignItems: 'center', gap: 4 },
  actionLabel: { ...typography.caption, color: colors.primary },
});

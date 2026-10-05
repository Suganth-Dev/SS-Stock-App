import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useRoute } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { challanPdfService, type ChallanData } from '../../services/challanPdfService';
import { exportService } from '../../services/exportService';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'ChallanPreview'>;

export function ChallanPreviewScreen() {
  const route = useRoute<Props['route']>();
  const { challanId } = route.params;

  const [data, setData] = useState<ChallanData | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    challanPdfService.getChallanData(challanId).then(setData);
  }, [challanId]);

  if (!data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const html = challanPdfService.buildChallanHtml(data);
  const filename = `${data.companyName}_${data.challanNumber}`;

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
      <View style={styles.previewWrap}>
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
        <ActionButton icon="print-outline" label="Print" disabled={busy} onPress={() => withBusy(() => exportService.printPdf(html))} />
      </View>
    </View>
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
  previewWrap: {
    flex: 1,
    margin: spacing.lg,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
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

import React, { useCallback, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { companyService, type NotificationSettingsInput } from '../../services/companyService';
import { notificationService } from '../../services/notificationService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, spacing, typography } from '../../theme';

export function NotificationSettingsScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [lowStockAlertsEnabled, setLowStockAlertsEnabled] = useState(true);
  const [outOfStockAlertsEnabled, setOutOfStockAlertsEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [defaultThreshold, setDefaultThreshold] = useState('2');
  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);
  const [savingThreshold, setSavingThreshold] = useState(false);
  const [thresholdError, setThresholdError] = useState<string | undefined>();

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((row) => {
      if (!row) return;
      setLowStockAlertsEnabled(row.lowStockAlertsEnabled);
      setOutOfStockAlertsEnabled(row.outOfStockAlertsEnabled);
      setSoundEnabled(row.notificationSoundEnabled);
      setVibrationEnabled(row.notificationVibrationEnabled);
      setDefaultThreshold(String(row.defaultLowStockThreshold));
    });
    notificationService.hasPermission().then(setPermissionGranted);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const persist = async (overrides: Partial<NotificationSettingsInput>) => {
    const payload: NotificationSettingsInput = {
      lowStockAlertsEnabled,
      outOfStockAlertsEnabled,
      notificationSoundEnabled: soundEnabled,
      notificationVibrationEnabled: vibrationEnabled,
      defaultLowStockThreshold: Number(defaultThreshold) || 0,
      ...overrides,
    };
    await companyService.updateNotificationSettings(companyId, payload);
  };

  const handleGrantPermission = async () => {
    const granted = await notificationService.requestPermissions();
    setPermissionGranted(granted);
  };

  const handleSaveThreshold = async () => {
    setThresholdError(undefined);
    setSavingThreshold(true);
    try {
      await persist({ defaultLowStockThreshold: Number(defaultThreshold) });
    } catch (e) {
      setThresholdError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSavingThreshold(false);
    }
  };

  return (
    <Screen>
      {permissionGranted === false ? (
        <Card style={styles.permissionCard}>
          <Text style={typography.h3}>Enable Notifications</Text>
          <Text style={styles.hint}>Allow this app to send you a device notification when stock runs low.</Text>
          <Button label="Grant Notification Access" onPress={handleGrantPermission} style={styles.spacer} />
        </Card>
      ) : null}

      <Card style={styles.card}>
        <SettingRow label="Low Stock Alerts" value={lowStockAlertsEnabled} onChange={(v) => { setLowStockAlertsEnabled(v); persist({ lowStockAlertsEnabled: v }); }} />
        <SettingRow label="Out of Stock Alerts" value={outOfStockAlertsEnabled} onChange={(v) => { setOutOfStockAlertsEnabled(v); persist({ outOfStockAlertsEnabled: v }); }} />
        <SettingRow label="Sound" value={soundEnabled} onChange={(v) => { setSoundEnabled(v); persist({ notificationSoundEnabled: v }); }} />
        <SettingRow label="Vibration" value={vibrationEnabled} onChange={(v) => { setVibrationEnabled(v); persist({ notificationVibrationEnabled: v }); }} last />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Low Stock Default</Text>
        <Text style={styles.hint}>Used as the starting alert level for every new item you add.</Text>
        <View style={styles.spacer} />
        <Input keyboardType="number-pad" value={defaultThreshold} onChangeText={setDefaultThreshold} error={thresholdError} />
        <Button label={savingThreshold ? 'Saving…' : 'Save'} variant="ghost" onPress={handleSaveThreshold} loading={savingThreshold} />
      </Card>
    </Screen>
  );
}

function SettingRow({ label, value, onChange, last }: { label: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={typography.body}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: undefined }} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  permissionCard: { marginBottom: spacing.lg, backgroundColor: colors.warningLight, borderColor: colors.warning },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  spacer: { marginTop: spacing.md },
});

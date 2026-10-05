import React, { useCallback, useState } from 'react';
import { Alert, Switch, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { backupService } from '../../services/backupService';
import { driveBackupService } from '../../services/driveBackupService';
import { useDriveAccountStore, persistDriveAutoBackupEnabled } from '../../store/driveAccountStore';
import { getBackupFreshness, type BackupFreshness } from '../../utils/driveBackupSchedule';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

dayjs.extend(relativeTime);

const FRESHNESS_COPY: Record<BackupFreshness, (lastBackupAt: string | null) => string> = {
  never: () => 'No backup yet',
  'up-to-date': (lastBackupAt) => `✓ Up to date — last backup ${dayjs(lastBackupAt!).fromNow()}`,
  stale: (lastBackupAt) => `⚠ Last backup was ${dayjs(lastBackupAt!).fromNow()}`,
};

const FRESHNESS_TONE: Record<BackupFreshness, { box: object; text: object }> = {
  never: { box: { backgroundColor: colors.background }, text: { color: colors.textSecondary } },
  'up-to-date': { box: { backgroundColor: colors.successLight }, text: { color: colors.success } },
  stale: { box: { backgroundColor: colors.warningLight }, text: { color: colors.warning } },
};

export function CloudBackupScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const signedInEmail = useDriveAccountStore((s) => s.signedInEmail);
  const autoBackupEnabled = useDriveAccountStore((s) => s.autoBackupEnabled);
  const lastBackupAt = useDriveAccountStore((s) => s.lastBackupAt);
  const lastBackupCounts = useDriveAccountStore((s) => s.lastBackupCounts);
  const lastBackupError = useDriveAccountStore((s) => s.lastBackupError);

  const [now, setNow] = useState(() => new Date());
  const [signingIn, setSigningIn] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
    }, []),
  );

  const freshness = getBackupFreshness({ lastBackupAt, now });

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await driveBackupService.signIn();
    } catch (e) {
      Alert.alert('Sign-in failed', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await driveBackupService.signOut();
  };

  const handleToggleAutoBackup = async (value: boolean) => {
    useDriveAccountStore.getState().setAutoBackupEnabled(value);
    await persistDriveAutoBackupEnabled(value);
  };

  const runBackup = async (force: boolean) => {
    setBackingUp(true);
    try {
      const result = await driveBackupService.backupNow({ force });
      if (result.conflict) {
        Alert.alert(
          'Newer backup found',
          "A newer backup from another device was found. Overwriting it will replace that device's data with this device's. Continue?",
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Overwrite', style: 'destructive', onPress: () => runBackup(true) },
          ],
        );
      }
    } catch (e) {
      Alert.alert('Backup failed', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreFromDrive = async () => {
    setRestoring(true);
    try {
      const existing = await driveBackupService.findExistingBackupFile();
      if (!existing) {
        Alert.alert('No backup found', 'No backup was found in Google Drive for this account.');
        return;
      }
      const zipUri = await driveBackupService.downloadBackupToLocalFile(existing.id);
      const manifest = await backupService.readManifest(zipUri);
      navigation.navigate('RestoreConfirm', { zipUri, manifest, origin: 'settings' });
    } catch (e) {
      Alert.alert('Restore failed', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setRestoring(false);
    }
  };

  if (!signedInEmail) {
    return (
      <Screen>
        <Card style={styles.card}>
          <Text style={typography.h3}>Cloud Backup</Text>
          <View style={styles.spacer} />
          <Text style={styles.hint}>
            Sign in with Google to automatically back up every business, item, photo and setting on this device to
            your own Google Drive — so an uninstall, a lost phone or a factory reset doesn't mean lost data. This is
            optional; the app works exactly the same without it.
          </Text>
          <Button label="Continue with Google" onPress={handleSignIn} loading={signingIn} style={styles.button} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={typography.h3}>{signedInEmail}</Text>
        <View style={styles.spacer} />
        <Button label="Sign Out" variant="ghost" onPress={handleSignOut} style={styles.button} />
      </Card>

      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={typography.body}>Automatic Backup</Text>
            <Text style={styles.hint}>
              Your data is automatically backed up to Google Drive when the app is active or closed, at most once
              every 6 hours. Use "Back Up Now" for an immediate backup.
            </Text>
          </View>
          <Switch value={autoBackupEnabled} onValueChange={handleToggleAutoBackup} trackColor={{ true: colors.primary, false: undefined }} />
        </View>
      </Card>

      <Card style={styles.card}>
        <View style={[styles.statusBox, FRESHNESS_TONE[freshness].box]}>
          <Text style={[styles.statusText, FRESHNESS_TONE[freshness].text]}>{FRESHNESS_COPY[freshness](lastBackupAt)}</Text>
        </View>
        {lastBackupCounts ? (
          <>
            <View style={styles.spacer} />
            <Text style={styles.hint}>
              Backup contains: {lastBackupCounts.companyCount} Businesses, {lastBackupCounts.itemCount} Items,{' '}
              {lastBackupCounts.saleCount} Sales, {lastBackupCounts.purchaseCount} Purchases
              {lastBackupCounts.partyCount != null ? `, ${lastBackupCounts.partyCount} Parties` : ''}
            </Text>
          </>
        ) : null}
        {lastBackupError ? (
          <>
            <View style={styles.spacer} />
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{lastBackupError}</Text>
            </View>
          </>
        ) : null}
        <View style={styles.spacer} />
        <Button label="Back Up Now" onPress={() => runBackup(false)} loading={backingUp} style={styles.button} />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Restore from Google Drive</Text>
        <View style={styles.spacer} />
        <Text style={styles.hint}>
          Downloads the backup stored in this Google account's Drive and shows you exactly what's inside before
          anything is changed.
        </Text>
        <Button
          label="Restore from Google Drive"
          variant="secondary"
          onPress={handleRestoreFromDrive}
          loading={restoring}
          style={styles.button}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  spacer: { height: spacing.sm },
  hint: { ...typography.body, color: colors.textSecondary },
  button: { marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowText: { flex: 1 },
  statusBox: { borderRadius: radius.md, padding: spacing.md },
  statusText: { ...typography.body, fontWeight: '600' },
  errorBox: { backgroundColor: colors.dangerLight, borderRadius: radius.md, padding: spacing.sm },
  errorText: { ...typography.body, color: colors.danger },
});

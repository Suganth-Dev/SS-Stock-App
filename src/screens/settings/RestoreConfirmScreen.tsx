import React, { useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import dayjs from 'dayjs';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { backupService, RestoreDestructivePhaseError } from '../../services/backupService';
import { useDriveAccountStore } from '../../store/driveAccountStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'RestoreConfirm'>;

export function RestoreConfirmScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { zipUri, manifest, origin = 'settings' } = route.params;
  const signedInEmail = useDriveAccountStore((s) => s.signedInEmail);

  const [restoring, setRestoring] = useState(false);
  const [failure, setFailure] = useState<{ message: string; rolledBack: boolean } | null>(null);

  useFocusEffect(
    React.useCallback(() => {
      if (!restoring && !failure) return;
      navigation.setOptions({ headerLeft: () => null, gestureEnabled: false });
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
      return () => subscription.remove();
    }, [restoring, failure, navigation]),
  );

  const runRestore = async () => {
    setRestoring(true);
    try {
      const result = await backupService.restoreBackup(zipUri);
      Alert.alert(
        'Restore Complete',
        `"${result.companyName}" and all backed-up data have been restored successfully.`,
        [
          {
            text: 'Open Dashboard',
            onPress: () => {
              try {
                if (navigation.canGoBack()) {
                  navigation.popToTop();
                }
              } catch {}
              try {
                (navigation as any).navigate('Home');
              } catch {}
            },
          },
        ],
        { cancelable: false },
      );
    } catch (e) {
      if (e instanceof RestoreDestructivePhaseError) {
        setFailure({ message: e.message, rolledBack: e.rolledBack });
      } else {
        Alert.alert('Restore failed', e instanceof Error ? e.message : 'Something went wrong');
        setRestoring(false);
      }
    }
  };

  const handleRestore = () => {
    const destructiveCopy =
      origin === 'onboarding'
        ? 'This will load the businesses, items, sales and photos from this backup onto the device.'
        : 'This will permanently replace every business, item, sale, purchase and photo currently on this device. This cannot be undone.';
    Alert.alert('Restore this backup?', destructiveCopy, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Restore', style: 'destructive', onPress: runRestore },
    ]);
  };

  if (failure) {
    return (
      <Screen>
        <View style={styles.doneWrap}>
          <Text style={typography.h2}>Restore Didn't Finish</Text>
          <Text style={[styles.hint, styles.doneText]}>
            {failure.rolledBack
              ? 'Something went wrong partway through, but your previous data was automatically restored and remains safe.'
              : "Something went wrong partway through, and the automatic recovery didn't complete either. Please try reopening the app."}
          </Text>
          <Text style={[styles.hint, { color: colors.danger }]}>{failure.message}</Text>
          {failure.rolledBack && (
            <Button
              label="Go Back"
              variant="secondary"
              onPress={() => navigation.goBack()}
              style={{ marginTop: spacing.lg }}
            />
          )}
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      {restoring && (
        <View style={styles.restoringOverlay}>
          <Card style={styles.restoringCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[typography.h3, { marginTop: spacing.md, textAlign: 'center' }]}>
              Restoring your data...
            </Text>
            <Text style={[styles.hint, { textAlign: 'center', marginTop: spacing.xs }]}>
              Please don't close or minimize the app.
            </Text>
          </Card>
        </View>
      )}

      <Card style={styles.card}>
        <Text style={typography.h3}>Backup Found</Text>
        <View style={styles.spacer} />
        {signedInEmail && <Row label="Google Account" value={signedInEmail} />}
        <Row label="Created" value={dayjs(manifest.createdAt).format('DD MMM YYYY, h:mm A')} />
        <Row label="Businesses" value={String(manifest.companyCount)} />
        <Row label="Items" value={String(manifest.itemCount)} />
        <Row label="Customers/Suppliers" value={String(manifest.partyCount ?? '—')} />
        <Row label="Sales" value={String(manifest.saleCount)} />
        <Row label="Purchases" value={String(manifest.purchaseCount)} />
        <Row label="Payments" value={String(manifest.paymentCount ?? '—')} />
        <Row label="Expenses" value={String(manifest.expenseCount ?? '—')} />
        <Row label="Delivery Challans" value={String(manifest.challanCount ?? '—')} />
        <Row label="Item Photos" value={String(manifest.imageCount)} />
        <Row label="Business Logos" value={String(manifest.logoCount ?? '—')} />
      </Card>

      <Card style={styles.card}>
        <Text style={styles.moreDetailsTitle}>More Details</Text>
        <Row label="Stock Movements" value={String(manifest.stockMovementCount ?? '—')} />
        <Row label="Activity Log Entries" value={String(manifest.activityLogCount ?? '—')} />
        <Row label="Notifications" value={String(manifest.notificationCount ?? '—')} />
      </Card>

      <View style={styles.warningBox}>
        <Text style={styles.warningText}>
          {origin === 'onboarding'
            ? "There's nothing on this device yet, so restoring is safe — it will simply bring in everything from this backup file."
            : '⚠ This will replace all existing data on this device. This cannot be undone.'}
        </Text>
      </View>

      <Button label="Restore Backup" variant="danger" onPress={handleRestore} loading={restoring} style={styles.button} />
      {origin === 'onboarding' ? (
        <Button
          label="Start Fresh"
          variant="secondary"
          onPress={() => (navigation as any).navigate('AddCompany')}
          disabled={restoring}
          style={styles.button}
        />
      ) : (
        <Button
          label="Cancel"
          variant="ghost"
          onPress={() => navigation.goBack()}
          disabled={restoring}
          style={styles.button}
        />
      )}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  spacer: { height: spacing.sm },
  hint: { ...typography.body, color: colors.textSecondary },
  moreDetailsTitle: { ...typography.caption, color: colors.textSecondary, fontWeight: '700', marginBottom: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  warningBox: {
    backgroundColor: colors.dangerLight,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  warningText: { ...typography.body, color: colors.danger, fontWeight: '600' },
  button: { marginTop: spacing.md },
  doneWrap: { alignItems: 'center', marginTop: spacing.xxl, gap: spacing.md, paddingHorizontal: spacing.lg },
  doneText: { textAlign: 'center' },
  restoringOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 999,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  restoringCard: {
    width: '100%',
    padding: spacing.xl,
    alignItems: 'center',
  },
});

import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { devSeedService, type RemoveSummary, type SeedSummary } from '../../services/devSeedService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, spacing, typography } from '../../theme';

export function SeedDataScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [checking, setChecking] = useState(true);
  const [hasDemoData, setHasDemoData] = useState(false);
  const [running, setRunning] = useState(false);
  const [summary, setSummary] = useState<SeedSummary | null>(null);
  const [removeSummary, setRemoveSummary] = useState<RemoveSummary | null>(null);
  const [error, setError] = useState<string | undefined>();

  const refreshStatus = useCallback(async () => {
    setChecking(true);
    try {
      const exists = await devSeedService.hasDemoData(companyId);
      setHasDemoData(exists);
    } finally {
      setChecking(false);
    }
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      refreshStatus();
    }, [refreshStatus]),
  );

  const handleSeed = () => {
    Alert.alert(
      'Add a full year of demo data?',
      'This will add sample categories, items, customers, suppliers, a transporter, and roughly a year of purchases, sales, payments, a delivery challan and expenses to the CURRENTLY ACTIVE business, so you can click through every screen — including monthly/yearly reports — with real data. It does not remove or change anything already here.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add Demo Data',
          onPress: async () => {
            setError(undefined);
            setRemoveSummary(null);
            setRunning(true);
            try {
              const result = await devSeedService.seedDemoData(companyId);
              setSummary(result);
              await refreshStatus();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Something went wrong');
              // A failed run may still have saved a partial tracked record before throwing —
              // refresh so the Add/Remove buttons immediately reflect the true state instead of
              // only updating after leaving and returning to this screen.
              await refreshStatus();
            } finally {
              setRunning(false);
            }
          },
        },
      ],
    );
  };

  const handleRemove = () => {
    Alert.alert(
      'Remove demo data?',
      'This removes ONLY the exact records this Seed Demo Data feature created — nothing else. Anything you have added, edited or sold yourself since seeding (including a sale that used a seeded item or customer) is never touched or deleted. If a seeded item or customer is still in use by something you added, it is safely left in place instead of being removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove Demo Data',
          style: 'destructive',
          onPress: async () => {
            setError(undefined);
            setSummary(null);
            setRunning(true);
            try {
              const result = await devSeedService.removeDemoData(companyId);
              setRemoveSummary(result);
              await refreshStatus();
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Something went wrong');
              // A failed run may still have saved a partial tracked record before throwing —
              // refresh so the Add/Remove buttons immediately reflect the true state instead of
              // only updating after leaving and returning to this screen.
              await refreshStatus();
            } finally {
              setRunning(false);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={typography.h3}>Seed Demo Data</Text>
        <Text style={styles.hint}>
          Adds a realistic mixed dataset spanning roughly a year to the active business — items across categories
          (including some low-stock and out-of-stock ones), customers, a supplier, a transporter, monthly restock
          purchases, 14-20 sales per month (including a walk-in and an unpaid one), standalone payments, a delivery
          challan, direct stock in/out adjustments, and expenses.
        </Text>
        <Text style={styles.hint}>This is a developer/testing utility — remove this screen before a real release.</Text>
        <Button
          label={running ? 'Working…' : 'Add Demo Data'}
          onPress={handleSeed}
          loading={running}
          disabled={running || checking || hasDemoData}
          style={styles.button}
        />
        {hasDemoData ? (
          <Text style={styles.hint}>Demo data is already present. Remove it below before seeding again.</Text>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Remove Demo Data</Text>
        <Text style={styles.hint}>
          Deletes only the records the Add Demo Data button created. Anything you added yourself in the meantime is
          never touched, even if it reuses a seeded item or customer.
        </Text>
        <Button
          label={running ? 'Working…' : 'Remove Demo Data'}
          variant="danger"
          onPress={handleRemove}
          loading={running}
          disabled={running || checking || !hasDemoData}
          style={styles.button}
        />
        {!checking && !hasDemoData ? <Text style={styles.hint}>No demo data found for this business.</Text> : null}
      </Card>

      {error ? (
        <Card style={styles.card}>
          <Text style={styles.error}>{error}</Text>
        </Card>
      ) : null}

      {summary ? (
        <Card style={styles.card}>
          <Text style={typography.h3}>Demo Data Added</Text>
          <View style={styles.spacer} />
          <Row label="Categories" value={summary.categories} />
          <Row label="Items" value={summary.items} />
          <Row label="Parties" value={summary.parties} />
          <Row label="Stock Adjustments" value={summary.stockAdjustments} />
          <Row label="Purchases" value={summary.purchases} />
          <Row label="Sales" value={summary.sales} />
          <Row label="Payments" value={summary.payments} />
          <Row label="Delivery Challans" value={summary.challans} />
          <Row label="Expenses" value={summary.expenses} />
          <Text style={styles.hint}>Go check Dashboard, Items, Stock, Sales, Purchases, Parties and Reports now.</Text>
        </Card>
      ) : null}

      {removeSummary ? (
        <Card style={styles.card}>
          <Text style={typography.h3}>Demo Data Removed</Text>
          <View style={styles.spacer} />
          <Row label="Categories" value={removeSummary.categories} />
          <Row label="Items" value={removeSummary.items} />
          <Row label="Parties" value={removeSummary.parties} />
          <Row label="Stock Adjustments" value={removeSummary.stockAdjustments} />
          <Row label="Purchases" value={removeSummary.purchases} />
          <Row label="Sales" value={removeSummary.sales} />
          <Row label="Payments" value={removeSummary.payments} />
          <Row label="Delivery Challans" value={removeSummary.challans} />
          <Row label="Expenses" value={removeSummary.expenses} />
          {removeSummary.skippedItems > 0 || removeSummary.skippedParties > 0 ? (
            <Text style={styles.hint}>
              Kept {removeSummary.skippedItems} item(s) and {removeSummary.skippedParties} customer/supplier(s) that you
              had already used in your own records, instead of removing them.
            </Text>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm },
  button: { marginTop: spacing.md },
  spacer: { height: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.body, color: colors.textPrimary, fontWeight: '700' },
  error: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
  },
});

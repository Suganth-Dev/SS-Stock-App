import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { FormModal } from '../../components/FormModal';
import { StatusBadge } from '../../components/StatusBadge';
import { partyLedgerService } from '../../services/partyLedgerService';
import { partyService } from '../../services/partyService';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { Payment } from '../../db/repositories/paymentRepository';

type Props = NativeStackScreenProps<MoreStackParamList, 'PaymentDetail'>;

function formatCurrency(value: number): string {
  return `₹${value.toFixed(2)}`;
}

export function PaymentDetailScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { paymentId } = route.params;

  const [payment, setPayment] = useState<Payment | null>(null);
  const [partyName, setPartyName] = useState<string | null>(null);

  const [voidModalVisible, setVoidModalVisible] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidSubmitting, setVoidSubmitting] = useState(false);
  const [voidError, setVoidError] = useState<string | undefined>();

  const load = useCallback(async () => {
    const row = await partyLedgerService.getPayment(paymentId);
    if (!row) return;
    setPayment(row);
    if (row.partyId != null) {
      const party = await partyService.getParty(row.partyId);
      setPartyName(party?.name ?? null);
    } else {
      setPartyName('Walk-in / No Party');
    }
  }, [paymentId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleVoid = async () => {
    setVoidError(undefined);
    setVoidSubmitting(true);
    try {
      await partyLedgerService.voidPayment(paymentId, voidReason.trim() || 'No reason given');
      setVoidModalVisible(false);
      load();
    } catch (e) {
      setVoidError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setVoidSubmitting(false);
    }
  };

  if (!payment) {
    return (
      <Screen>
        <Text style={styles.loading}>Loading…</Text>
      </Screen>
    );
  }

  const isVoid = payment.status === 'VOID';

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={typography.h2}>{payment.paymentType === 'in' ? 'Payment Received' : 'Payment Paid'}</Text>
          <Text style={styles.subtitle}>{partyName ?? 'Unknown Party'}</Text>
        </View>
        <StatusBadge label={payment.status} tone={isVoid ? 'danger' : 'success'} />
      </View>

      {isVoid ? <Text style={styles.voidNotice}>Voided: {payment.voidReason}</Text> : null}

      <Card style={styles.card}>
        <Row label="Amount" value={formatCurrency(payment.amount)} emphasize />
        <Row label="Method" value={payment.paymentMethod.charAt(0).toUpperCase() + payment.paymentMethod.slice(1)} />
        <Row label="Date" value={payment.paymentDate.toLocaleDateString()} />
        {payment.notes ? <Row label="Notes" value={payment.notes} /> : null}
      </Card>

      {!isVoid ? (
        <Button label="Void Payment" variant="danger" onPress={() => setVoidModalVisible(true)} style={styles.voidButton} />
      ) : null}

      <FormModal
        visible={voidModalVisible}
        title="Void Payment"
        onClose={() => setVoidModalVisible(false)}
        onSubmit={handleVoid}
        submitLabel="Void"
        submitting={voidSubmitting}
      >
        <Text style={styles.voidWarning}>
          This excludes the payment from every balance and ledger total. The record stays visible, marked VOID. This cannot be undone.
        </Text>
        {voidError ? <Text style={styles.modalError}>{voidError}</Text> : null}
        <Input label="Reason" placeholder="e.g. Entered by mistake" value={voidReason} onChangeText={setVoidReason} autoFocus />
      </FormModal>
    </Screen>
  );
}

function Row({ label, value, emphasize }: { label: string; value: string; emphasize?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, emphasize && styles.rowValueEmphasis]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { ...typography.body, color: colors.textSecondary },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.sm },
  headerText: { flex: 1 },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: 2 },
  voidNotice: { ...typography.body, color: colors.danger, marginBottom: spacing.md },
  card: { marginBottom: spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  rowValueEmphasis: { ...typography.cardValue, color: colors.primary },
  voidButton: { marginBottom: spacing.xl },
  voidWarning: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  modalError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
});

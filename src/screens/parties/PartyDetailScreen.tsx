import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { FormModal } from '../../components/FormModal';
import { StatusBadge } from '../../components/StatusBadge';
import { partyService } from '../../services/partyService';
import { partyLedgerService, type LedgerEntry } from '../../services/partyLedgerService';
import { paymentMethods, type PaymentMethod } from '../../db/schema';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { Party } from '../../db/repositories/partyRepository';

type Props = NativeStackScreenProps<MoreStackParamList, 'PartyDetail'>;

const PAYMENT_METHOD_OPTIONS = paymentMethods.map((method) => ({
  label: method.charAt(0).toUpperCase() + method.slice(1),
  value: method,
}));

function formatCurrency(value: number): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}₹${Math.abs(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function PartyDetailScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { partyId } = route.params;

  const [party, setParty] = useState<Party | null>(null);
  const [balance, setBalance] = useState(0);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);

  const [modalVisible, setModalVisible] = useState(false);
  const [paymentType, setPaymentType] = useState<'in' | 'out'>('in');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const load = useCallback(async () => {
    const row = await partyService.getParty(partyId);
    if (!row) return;
    setParty(row);
    navigation.setOptions({ title: row.name });
    const ledger = await partyLedgerService.getLedger(partyId);
    setBalance(ledger.balance);
    setEntries(ledger.entries);
  }, [partyId, navigation]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openInvoice = (entry: LedgerEntry) => {
    const saleId = Number(entry.id.replace('sale-', ''));
    (navigation as any).navigate('Sales', { screen: 'InvoicePreview', params: { saleId } });
  };

  const openLedgerEntry = (entry: LedgerEntry) => {
    if (entry.kind === 'sale') {
      const saleId = Number(entry.id.replace('sale-', ''));
      (navigation as any).navigate('Sales', { screen: 'SaleDetail', params: { saleId } });
    } else if (entry.kind === 'purchase') {
      const purchaseId = Number(entry.id.replace('purchase-', ''));
      navigation.navigate('PurchaseDetail', { purchaseId });
    } else if (entry.kind === 'payment_in' || entry.kind === 'payment_out') {
      const paymentId = Number(entry.id.replace('payment-', ''));
      navigation.navigate('PaymentDetail', { paymentId });
    }
  };

  const openPaymentModal = (type: 'in' | 'out') => {
    setPaymentType(type);
    setAmount('');
    setPaymentMethod('cash');
    setNotes('');
    setError(undefined);
    setModalVisible(true);
  };

  const handleSubmitPayment = async () => {
    if (!party) return;
    setError(undefined);
    setSubmitting(true);
    try {
      await partyLedgerService.recordPayment({
        companyId: party.companyId,
        partyId: party.id,
        amount: Number(amount),
        paymentType,
        paymentMethod,
        notes: notes.trim() || null,
      });
      setModalVisible(false);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  if (!party) {
    return (
      <Screen>
        <Text style={styles.loading}>Loading…</Text>
      </Screen>
    );
  }

  const balanceLabel = balance > 0 ? 'To Receive' : balance < 0 ? 'To Pay' : 'Settled';
  const balanceColor = balance > 0 ? colors.success : balance < 0 ? colors.danger : colors.textMuted;

  return (
    <Screen scroll={false}>
      <Card style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>{balanceLabel}</Text>
        <Text style={[styles.balanceValue, { color: balanceColor }]}>{formatCurrency(Math.abs(balance))}</Text>
        {party.mobile ? <Text style={styles.contact}>{party.mobile}</Text> : null}
        <Button label="Edit Party" variant="ghost" onPress={() => navigation.navigate('EditParty', { partyId })} style={styles.editButton} />
      </Card>

      <View style={styles.actionRow}>
        <Button label="Payment In" onPress={() => openPaymentModal('in')} style={styles.actionButton} />
        <Button label="Payment Out" variant="danger" onPress={() => openPaymentModal('out')} style={styles.actionButton} />
      </View>

      <Text style={styles.sectionTitle}>Ledger</Text>

      <FlatList
        style={styles.list}
        data={entries}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const interactive = item.kind !== 'opening';
          return (
            <Pressable
              style={[styles.entryRow, item.voided && styles.entryRowVoided]}
              onPress={interactive ? () => openLedgerEntry(item) : undefined}
            >
              <View style={styles.entryText}>
                <View style={styles.entryTitleLine}>
                  <Text style={typography.body}>{item.label}</Text>
                  {item.voided ? <StatusBadge label="VOID" tone="danger" /> : null}
                </View>
                <Text style={styles.entryDate}>{item.date.toLocaleDateString()}</Text>
              </View>
              <View style={styles.entryAmounts}>
                <Text
                  style={[
                    styles.entryAmount,
                    { color: item.voided ? colors.textMuted : item.amount >= 0 ? colors.success : colors.danger },
                  ]}
                >
                  {item.amount >= 0 ? '+' : ''}
                  {formatCurrency(item.amount)}
                </Text>
                <Text style={styles.entryBalance}>Balance: {formatCurrency(item.balanceAfter)}</Text>
              </View>
              {item.kind === 'sale' ? (
                <Pressable hitSlop={8} onPress={() => openInvoice(item)} style={styles.invoiceButton}>
                  <Ionicons name="receipt-outline" size={20} color={colors.primary} />
                </Pressable>
              ) : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={<Text style={styles.empty}>No ledger activity yet.</Text>}
      />

      <FormModal
        visible={modalVisible}
        title={paymentType === 'in' ? 'Payment In' : 'Payment Out'}
        onClose={() => setModalVisible(false)}
        onSubmit={handleSubmitPayment}
        submitDisabled={!amount.trim() || Number(amount) <= 0}
        submitting={submitting}
      >
        {error ? <Text style={styles.modalError}>{error}</Text> : null}
        <Input label="Amount" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} autoFocus />
        <Select label="Payment Method" value={paymentMethod} options={PAYMENT_METHOD_OPTIONS} onChange={setPaymentMethod} />
        <Input label="Notes (optional)" value={notes} onChangeText={setNotes} />
      </FormModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { ...typography.body, color: colors.textSecondary },
  balanceCard: { alignItems: 'center', marginBottom: spacing.md },
  balanceLabel: { ...typography.body, color: colors.textSecondary },
  balanceValue: { fontSize: 32, fontWeight: '700', marginTop: spacing.xs },
  contact: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  editButton: { marginTop: spacing.md },
  actionRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  actionButton: { flex: 1 },
  sectionTitle: { ...typography.h3, marginBottom: spacing.sm },
  list: { flex: 1 },
  listContent: { paddingBottom: spacing.xxl },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  invoiceButton: { marginLeft: spacing.sm, padding: spacing.xs },
  entryRowVoided: { opacity: 0.6 },
  entryText: { flex: 1 },
  entryTitleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  entryDate: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  entryAmounts: { alignItems: 'flex-end' },
  entryAmount: { ...typography.body, fontWeight: '700' },
  entryBalance: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl },
  modalError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
});

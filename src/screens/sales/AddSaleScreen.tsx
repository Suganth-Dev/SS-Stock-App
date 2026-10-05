import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Select, type SelectOption } from '../../components/Select';
import { Button } from '../../components/Button';
import { FormModal } from '../../components/FormModal';
import { QuickAddPartyModal } from '../../components/QuickAddPartyModal';
import { partyService } from '../../services/partyService';
import { partyLedgerService } from '../../services/partyLedgerService';
import { itemService } from '../../services/itemService';
import { saleService, type SaleLineInput } from '../../services/saleService';
import { useCompanyStore } from '../../store/companyStore';
import { paymentMethods, type PaymentMethod } from '../../db/schema';
import { colors, radius, spacing, typography } from '../../theme';
import type { SalesStackParamList } from '../../navigation/SalesStack';
import type { Party } from '../../db/repositories/partyRepository';
import type { Item } from '../../db/repositories/itemRepository';

type Props = NativeStackScreenProps<SalesStackParamList, 'AddSale'>;

const NO_CUSTOMER = -1;
const PAYMENT_METHOD_OPTIONS = paymentMethods.map((method) => ({
  label: method.charAt(0).toUpperCase() + method.slice(1),
  value: method,
}));

interface DraftLine {
  key: string;
  itemId: number;
  itemName: string;
  quantity: number;
  sellingPrice: number;
}

function formatCurrency(value: number): string {
  return `₹${value.toFixed(2)}`;
}

export function AddSaleScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<SalesStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [parties, setParties] = useState<Party[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [partyId, setPartyId] = useState<number>(NO_CUSTOMER);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [discount, setDiscount] = useState('0');
  const [tax, setTax] = useState('0');
  const [receivedAmount, setReceivedAmount] = useState('0');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const [lineModalVisible, setLineModalVisible] = useState(false);
  const [lineItemId, setLineItemId] = useState<number>(NO_CUSTOMER);
  const [lineQuantity, setLineQuantity] = useState('1');
  const [linePrice, setLinePrice] = useState('');
  const [quickAddCustomerVisible, setQuickAddCustomerVisible] = useState(false);
  const [creditWarning, setCreditWarning] = useState<string | undefined>();
  const [staleFormNotice, setStaleFormNotice] = useState<string | undefined>();

  // If the active business changes while this form is open with an in-progress selection (e.g.
  // the user switched businesses from another tab without submitting), the selected customer/
  // items belong to the OLD business and must never be silently submitted under the new one —
  // reset rather than risk a cross-company sale. The saleService write itself also independently
  // re-validates every id belongs to the active company as a last-line-of-defense backstop.
  const previousCompanyIdRef = useRef(companyId);
  useEffect(() => {
    if (previousCompanyIdRef.current !== companyId) {
      previousCompanyIdRef.current = companyId;
      const hadSelections = partyId !== NO_CUSTOMER || lines.length > 0;
      if (hadSelections) {
        setPartyId(NO_CUSTOMER);
        setLines([]);
        setStaleFormNotice('The active business changed, so this form was reset — please re-select the customer and items.');
      }
    }
    // Only re-run when companyId itself changes — partyId/lines are read once at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  const load = useCallback(() => {
    partyService.listParties(companyId).then((rows) => setParties(rows.filter((p) => p.type !== 'supplier' && p.type !== 'transporter')));
    itemService.listItems(companyId).then(setItems);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const addLineForItem = useCallback((item: Item) => {
    setLines((prev) => [
      ...prev,
      {
        key: `${item.id}-${Date.now()}`,
        itemId: item.id,
        itemName: item.name,
        quantity: 1,
        sellingPrice: item.sellingPrice,
      },
    ]);
  }, []);

  useEffect(() => {
    const scannedItemId = route.params?.scannedItemId;
    if (scannedItemId == null) return;
    const item = items.find((i) => i.id === scannedItemId);
    if (item) {
      addLineForItem(item);
    }
    navigation.setParams({ scannedItemId: undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.scannedItemId, items]);

  const partyOptions: SelectOption<number>[] = [
    { label: 'Walk-in Customer', value: NO_CUSTOMER },
    ...parties.map((p) => ({ label: p.name, value: p.id })),
  ];
  const itemOptions: SelectOption<number>[] = items.map((i) => ({ label: i.name, value: i.id }));

  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.sellingPrice, 0);
  const total = subtotal - (Number(discount) || 0) + (Number(tax) || 0);
  const dueAmount = total - (Number(receivedAmount) || 0);

  useEffect(() => {
    if (partyId === NO_CUSTOMER) {
      setCreditWarning(undefined);
      return;
    }
    const party = parties.find((p) => p.id === partyId);
    if (!party || party.creditLimit == null) {
      setCreditWarning(undefined);
      return;
    }
    let cancelled = false;
    partyLedgerService.getBalance(partyId).then((existingBalance) => {
      if (cancelled) return;
      const projectedBalance = existingBalance + dueAmount;
      if (projectedBalance > party.creditLimit!) {
        setCreditWarning(
          `This sale would take ${party.name}'s outstanding balance to ₹${projectedBalance.toFixed(2)}, over their ₹${party.creditLimit!.toFixed(2)} credit limit.`,
        );
      } else {
        setCreditWarning(undefined);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [partyId, parties, dueAmount]);

  const openLineModal = () => {
    setLineItemId(items[0]?.id ?? NO_CUSTOMER);
    setLineQuantity('1');
    setLinePrice(items[0] ? String(items[0].sellingPrice) : '');
    setLineModalVisible(true);
  };

  useEffect(() => {
    const selected = items.find((i) => i.id === lineItemId);
    if (selected && lineModalVisible) {
      setLinePrice(String(selected.sellingPrice));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineItemId]);

  const handleAddLine = () => {
    const selected = items.find((i) => i.id === lineItemId);
    if (!selected) return;
    setLines((prev) => [
      ...prev,
      {
        key: `${selected.id}-${Date.now()}`,
        itemId: selected.id,
        itemName: selected.name,
        quantity: Number(lineQuantity) || 0,
        sellingPrice: Number(linePrice) || 0,
      },
    ]);
    setLineModalVisible(false);
  };

  const handleRemoveLine = (key: string) => {
    setLines((prev) => prev.filter((line) => line.key !== key));
  };

  const handleSave = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      const saleLines: SaleLineInput[] = lines.map((line) => ({
        itemId: line.itemId,
        quantity: line.quantity,
        sellingPriceAtSale: line.sellingPrice,
      }));
      const sale = await saleService.createSale(companyId, {
        partyId: partyId === NO_CUSTOMER ? null : partyId,
        items: saleLines,
        discount: Number(discount) || 0,
        tax: Number(tax) || 0,
        receivedAmount: Number(receivedAmount) || 0,
        paymentMethod,
        notes: notes.trim() || null,
      });
      navigation.replace('SaleDetail', { saleId: sale.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      {staleFormNotice ? <Text style={styles.staleNotice}>⚠ {staleFormNotice}</Text> : null}
      {error ? <Text style={styles.formError}>{error}</Text> : null}

      <Card style={styles.card}>
        <Select
          label="Customer"
          value={partyId}
          options={partyOptions}
          onChange={setPartyId}
          searchable
          addNewLabel="+ Add New Customer"
          onAddNew={() => setQuickAddCustomerVisible(true)}
        />
        {creditWarning ? <Text style={styles.creditWarning}>⚠ {creditWarning}</Text> : null}
        <Select label="Payment Method" value={paymentMethod} options={PAYMENT_METHOD_OPTIONS} onChange={setPaymentMethod} />
      </Card>

      <Card style={styles.card}>
        <View style={styles.itemsHeader}>
          <Text style={typography.h3}>Items</Text>
          <Pressable style={styles.scanButton} onPress={() => navigation.navigate('ScanSaleItem')}>
            <Ionicons name="barcode-outline" size={20} color={colors.primary} />
            <Text style={styles.scanButtonText}>Scan</Text>
          </Pressable>
        </View>
        <View style={styles.spacer} />
        {lines.map((line) => (
          <View key={line.key} style={styles.lineRow}>
            <View style={styles.lineText}>
              <Text style={typography.body}>{line.itemName}</Text>
              <Text style={styles.lineSubtitle}>
                {line.quantity} × {formatCurrency(line.sellingPrice)} = {formatCurrency(line.quantity * line.sellingPrice)}
              </Text>
            </View>
            <Pressable hitSlop={8} onPress={() => handleRemoveLine(line.key)}>
              <Ionicons name="close-circle" size={22} color={colors.danger} />
            </Pressable>
          </View>
        ))}
        {lines.length === 0 ? <Text style={styles.empty}>No items added yet.</Text> : null}
        <Button label="+ Add Item" variant="ghost" onPress={openLineModal} disabled={items.length === 0} style={styles.spacer} />
        {items.length === 0 ? <Text style={styles.hint}>Add an item under the Items tab first.</Text> : null}
      </Card>

      <Card style={styles.card}>
        <Row label="Subtotal" value={formatCurrency(subtotal)} />
        <Input label="Discount" keyboardType="decimal-pad" value={discount} onChangeText={setDiscount} />
        <Input label="Tax" keyboardType="decimal-pad" value={tax} onChangeText={setTax} />
        <Row label="Total" value={formatCurrency(total)} emphasize />
      </Card>

      <Card style={styles.card}>
        <Input label="Received Amount" keyboardType="decimal-pad" value={receivedAmount} onChangeText={setReceivedAmount} />
        <Row label="Due Amount" value={formatCurrency(dueAmount)} />
        <Input label="Notes (optional)" value={notes} onChangeText={setNotes} />
      </Card>

      <Button label={submitting ? 'Saving…' : 'Save Sale'} onPress={handleSave} loading={submitting} disabled={lines.length === 0} />

      <FormModal
        visible={lineModalVisible}
        title="Add Item"
        onClose={() => setLineModalVisible(false)}
        onSubmit={handleAddLine}
        submitLabel="Add"
        submitDisabled={!lineQuantity.trim() || Number(lineQuantity) <= 0}
      >
        <Select label="Item" value={lineItemId} options={itemOptions} onChange={setLineItemId} />
        <Input label="Quantity" keyboardType="decimal-pad" value={lineQuantity} onChangeText={setLineQuantity} />
        <Input label="Selling Price" keyboardType="decimal-pad" value={linePrice} onChangeText={setLinePrice} />
      </FormModal>

      <QuickAddPartyModal
        visible={quickAddCustomerVisible}
        companyId={companyId}
        type="customer"
        title="Add Customer"
        onClose={() => setQuickAddCustomerVisible(false)}
        onCreated={(party) => {
          setQuickAddCustomerVisible(false);
          setPartyId(party.id);
          load();
        }}
      />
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
  card: { marginBottom: spacing.lg },
  spacer: { marginTop: spacing.md },
  itemsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  scanButton: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  scanButtonText: { ...typography.label, color: colors.primary },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  rowValueEmphasis: { ...typography.cardValue, color: colors.primary },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  lineText: { flex: 1 },
  lineSubtitle: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  empty: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.sm },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  formError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  staleNotice: {
    ...typography.caption,
    color: colors.warning,
    backgroundColor: colors.warningLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  creditWarning: {
    ...typography.caption,
    color: colors.warning,
    backgroundColor: colors.warningLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginTop: spacing.sm,
  },
});

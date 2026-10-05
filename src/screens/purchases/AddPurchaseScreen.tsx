import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Select, type SelectOption } from '../../components/Select';
import { Button } from '../../components/Button';
import { FormModal } from '../../components/FormModal';
import { QuickAddPartyModal } from '../../components/QuickAddPartyModal';
import { DatePickerField } from '../../components/DatePickerField';
import { partyService } from '../../services/partyService';
import { itemService } from '../../services/itemService';
import { purchaseService, type PurchaseLineInput } from '../../services/purchaseService';
import { useCompanyStore } from '../../store/companyStore';
import { paymentMethods, type PaymentMethod } from '../../db/schema';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { Party } from '../../db/repositories/partyRepository';
import type { Item } from '../../db/repositories/itemRepository';

const NO_SUPPLIER = -1;
const PAYMENT_METHOD_OPTIONS = paymentMethods.map((method) => ({
  label: method.charAt(0).toUpperCase() + method.slice(1),
  value: method,
}));

interface DraftLine {
  key: string;
  itemId: number;
  itemName: string;
  quantity: number;
  purchasePrice: number;
  mrp: number | null;
  batchNumber: string | null;
  expiryDate: Date | null;
}

function formatCurrency(value: number): string {
  return `₹${value.toFixed(2)}`;
}

export function AddPurchaseScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [parties, setParties] = useState<Party[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [partyId, setPartyId] = useState<number>(NO_SUPPLIER);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [discount, setDiscount] = useState('0');
  const [tax, setTax] = useState('0');
  const [paidAmount, setPaidAmount] = useState('0');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const [lineModalVisible, setLineModalVisible] = useState(false);
  const [lineItemId, setLineItemId] = useState<number>(NO_SUPPLIER);
  const [lineQuantity, setLineQuantity] = useState('1');
  const [linePrice, setLinePrice] = useState('');
  const [lineMrp, setLineMrp] = useState('');
  const [lineBatchNumber, setLineBatchNumber] = useState('');
  const [lineShowExpiry, setLineShowExpiry] = useState(false);
  const [lineExpiryDate, setLineExpiryDate] = useState<Date>(new Date());
  const [quickAddSupplierVisible, setQuickAddSupplierVisible] = useState(false);
  const [staleFormNotice, setStaleFormNotice] = useState<string | undefined>();

  // See AddSaleScreen.tsx for the full rationale: if the active business changes while this
  // form is open with an in-progress selection, the selected supplier/items belong to the OLD
  // business and must never be silently submitted under the new one.
  const previousCompanyIdRef = useRef(companyId);
  useEffect(() => {
    if (previousCompanyIdRef.current !== companyId) {
      previousCompanyIdRef.current = companyId;
      const hadSelections = partyId !== NO_SUPPLIER || lines.length > 0;
      if (hadSelections) {
        setPartyId(NO_SUPPLIER);
        setLines([]);
        setStaleFormNotice('The active business changed, so this form was reset — please re-select the supplier and items.');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  const load = useCallback(() => {
    partyService.listParties(companyId).then((rows) => setParties(rows.filter((p) => p.type !== 'customer' && p.type !== 'transporter')));
    itemService.listItems(companyId).then(setItems);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const partyOptions: SelectOption<number>[] = [
    { label: 'No Supplier', value: NO_SUPPLIER },
    ...parties.map((p) => ({ label: p.name, value: p.id })),
  ];
  const itemOptions: SelectOption<number>[] = items.map((i) => ({ label: i.name, value: i.id }));

  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.purchasePrice, 0);
  const total = subtotal - (Number(discount) || 0) + (Number(tax) || 0);
  const dueAmount = total - (Number(paidAmount) || 0);

  const openLineModal = () => {
    setLineItemId(items[0]?.id ?? NO_SUPPLIER);
    setLineQuantity('1');
    setLinePrice(items[0] ? String(items[0].purchasePrice) : '');
    setLineMrp(items[0]?.mrp != null ? String(items[0].mrp) : '');
    setLineBatchNumber('');
    setLineShowExpiry(false);
    setLineExpiryDate(new Date());
    setLineModalVisible(true);
  };

  useEffect(() => {
    const selected = items.find((i) => i.id === lineItemId);
    if (selected && lineModalVisible) {
      setLinePrice(String(selected.purchasePrice));
      setLineMrp(selected.mrp != null ? String(selected.mrp) : '');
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
        purchasePrice: Number(linePrice) || 0,
        mrp: lineMrp ? Number(lineMrp) : null,
        batchNumber: lineBatchNumber.trim() || null,
        expiryDate: lineShowExpiry ? lineExpiryDate : null,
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
      const purchaseLines: PurchaseLineInput[] = lines.map((line) => ({
        itemId: line.itemId,
        quantity: line.quantity,
        purchasePriceAtPurchase: line.purchasePrice,
        mrp: line.mrp,
        batchNumber: line.batchNumber,
        expiryDate: line.expiryDate,
      }));
      const purchase = await purchaseService.createPurchase(companyId, {
        partyId: partyId === NO_SUPPLIER ? null : partyId,
        items: purchaseLines,
        discount: Number(discount) || 0,
        tax: Number(tax) || 0,
        paidAmount: Number(paidAmount) || 0,
        paymentMethod,
        notes: notes.trim() || null,
      });
      navigation.replace('PurchaseDetail', { purchaseId: purchase.id });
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
          label="Supplier"
          value={partyId}
          options={partyOptions}
          onChange={setPartyId}
          searchable
          addNewLabel="+ Add New Supplier"
          onAddNew={() => setQuickAddSupplierVisible(true)}
        />
        <Select label="Payment Method" value={paymentMethod} options={PAYMENT_METHOD_OPTIONS} onChange={setPaymentMethod} />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Items</Text>
        <View style={styles.spacer} />
        {lines.map((line) => (
          <View key={line.key} style={styles.lineRow}>
            <View style={styles.lineText}>
              <Text style={typography.body}>{line.itemName}</Text>
              <Text style={styles.lineSubtitle}>
                {line.quantity} × {formatCurrency(line.purchasePrice)} = {formatCurrency(line.quantity * line.purchasePrice)}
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
        <Input label="Paid Amount" keyboardType="decimal-pad" value={paidAmount} onChangeText={setPaidAmount} />
        <Row label="Due Amount" value={formatCurrency(dueAmount)} />
        <Input label="Notes (optional)" value={notes} onChangeText={setNotes} />
      </Card>

      <Button
        label={submitting ? 'Saving…' : 'Save Purchase'}
        onPress={handleSave}
        loading={submitting}
        disabled={lines.length === 0}
      />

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
        <Input label="Purchase Price" keyboardType="decimal-pad" value={linePrice} onChangeText={setLinePrice} />
        <Input label="MRP (optional)" keyboardType="decimal-pad" value={lineMrp} onChangeText={setLineMrp} />
        <Input label="Batch/Lot Number (optional)" value={lineBatchNumber} onChangeText={setLineBatchNumber} />
        {lineShowExpiry ? (
          <DatePickerField label="Expiry Date" value={lineExpiryDate} onChange={setLineExpiryDate} />
        ) : (
          <Pressable onPress={() => setLineShowExpiry(true)}>
            <Text style={styles.linkText}>+ Add Expiry Date</Text>
          </Pressable>
        )}
      </FormModal>

      <QuickAddPartyModal
        visible={quickAddSupplierVisible}
        companyId={companyId}
        type="supplier"
        title="Add Supplier"
        onClose={() => setQuickAddSupplierVisible(false)}
        onCreated={(party) => {
          setQuickAddSupplierVisible(false);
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
  linkText: { ...typography.label, color: colors.primary, marginTop: spacing.xs, marginBottom: spacing.md },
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
});

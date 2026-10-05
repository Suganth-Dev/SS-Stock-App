import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { FormModal } from '../../components/FormModal';
import { StatusBadge } from '../../components/StatusBadge';
import { saleService } from '../../services/saleService';
import { partyService } from '../../services/partyService';
import { itemService } from '../../services/itemService';
import { colors, radius, spacing, typography } from '../../theme';
import type { SalesStackParamList } from '../../navigation/SalesStack';
import type { Sale, SaleItem } from '../../db/repositories/saleRepository';

type Props = NativeStackScreenProps<SalesStackParamList, 'SaleDetail'>;

interface LineDisplay extends SaleItem {
  itemName: string;
}

function formatCurrency(value: number): string {
  return `₹${value.toFixed(2)}`;
}

export function SaleDetailScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<SalesStackParamList>>();
  const { saleId } = route.params;

  const [sale, setSale] = useState<Sale | null>(null);
  const [lines, setLines] = useState<LineDisplay[]>([]);
  const [customerName, setCustomerName] = useState<string | null>(null);

  const [editingLine, setEditingLine] = useState<LineDisplay | null>(null);
  const [editQuantity, setEditQuantity] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | undefined>();

  const [returningLine, setReturningLine] = useState<LineDisplay | null>(null);
  const [returnQuantity, setReturnQuantity] = useState('');
  const [returnReason, setReturnReason] = useState('');
  const [returnSubmitting, setReturnSubmitting] = useState(false);
  const [returnError, setReturnError] = useState<string | undefined>();

  const [voidModalVisible, setVoidModalVisible] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidSubmitting, setVoidSubmitting] = useState(false);
  const [voidError, setVoidError] = useState<string | undefined>();

  const load = useCallback(async () => {
    const row = await saleService.getSale(saleId);
    if (!row) return;
    setSale(row);
    navigation.setOptions({ title: row.invoiceNumber });

    if (row.partyId != null) {
      const party = await partyService.getParty(row.partyId);
      setCustomerName(party?.name ?? null);
    } else {
      setCustomerName(null);
    }

    const items = await saleService.getSaleItems(saleId);
    const withNames = await Promise.all(
      items.map(async (line) => {
        const item = await itemService.getItem(line.itemId);
        return { ...line, itemName: item?.name ?? 'Unknown item' };
      }),
    );
    setLines(withNames);
  }, [saleId, navigation]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const openEdit = (line: LineDisplay) => {
    setEditingLine(line);
    setEditQuantity(String(line.quantity));
    setEditError(undefined);
  };

  const handleSubmitEdit = async () => {
    if (!editingLine) return;
    setEditError(undefined);
    setEditSubmitting(true);
    try {
      await saleService.updateSaleItem(editingLine.id, Number(editQuantity));
      setEditingLine(null);
      load();
    } catch (e) {
      setEditError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setEditSubmitting(false);
    }
  };

  const openReturn = (line: LineDisplay) => {
    setReturningLine(line);
    setReturnQuantity(String(line.quantity));
    setReturnReason('');
    setReturnError(undefined);
  };

  const handleSubmitReturn = async () => {
    if (!returningLine) return;
    setReturnError(undefined);
    setReturnSubmitting(true);
    try {
      await saleService.returnSaleItem(returningLine.id, Number(returnQuantity), returnReason.trim() || 'No reason given');
      setReturningLine(null);
      load();
    } catch (e) {
      setReturnError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setReturnSubmitting(false);
    }
  };

  const handleVoid = async () => {
    setVoidError(undefined);
    setVoidSubmitting(true);
    try {
      await saleService.voidSale(saleId, voidReason.trim() || 'No reason given');
      setVoidModalVisible(false);
      load();
    } catch (e) {
      setVoidError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setVoidSubmitting(false);
    }
  };

  if (!sale) {
    return (
      <Screen>
        <Text style={styles.loading}>Loading…</Text>
      </Screen>
    );
  }

  const isVoid = sale.status === 'VOID';
  const profit = lines.reduce((sum, line) => sum + (line.sellingPriceAtSale - line.purchaseCostAtSale) * line.quantity, 0);

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={typography.h2}>{sale.invoiceNumber}</Text>
          <Text style={styles.subtitle}>{customerName ?? 'Walk-in Customer'}</Text>
          <Text style={styles.subtitle}>{sale.invoiceDate.toLocaleDateString()}</Text>
        </View>
        <StatusBadge label={sale.status} tone={isVoid ? 'danger' : 'success'} />
      </View>

      {isVoid ? <Text style={styles.voidNotice}>Voided: {sale.voidReason}</Text> : null}

      <Card style={styles.card}>
        <Text style={typography.h3}>Items</Text>
        <View style={styles.spacer} />
        {lines.map((line) => (
          <View key={line.id} style={styles.lineRow}>
            <View style={styles.lineText}>
              <Text style={typography.body}>{line.itemName}</Text>
              <Text style={styles.lineSubtitle}>
                {line.quantity} × {formatCurrency(line.sellingPriceAtSale)} = {formatCurrency(line.total)}
              </Text>
            </View>
            {!isVoid ? (
              <View style={styles.lineActions}>
                <Pressable hitSlop={8} onPress={() => openReturn(line)}>
                  <Ionicons name="arrow-undo-outline" size={18} color={colors.warning} />
                </Pressable>
                <Pressable hitSlop={8} onPress={() => openEdit(line)}>
                  <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
                </Pressable>
              </View>
            ) : null}
          </View>
        ))}
      </Card>

      <Card style={styles.card}>
        <Row label="Subtotal" value={formatCurrency(sale.subtotal)} />
        <Row label="Discount" value={formatCurrency(sale.discount)} />
        <Row label="Tax" value={formatCurrency(sale.tax)} />
        <Row label="Total" value={formatCurrency(sale.total)} emphasize />
        <Row label="Received" value={formatCurrency(sale.receivedAmount)} />
        <Row label="Due" value={formatCurrency(sale.dueAmount)} />
      </Card>

      <Card style={styles.card}>
        <Row label="Profit" value={formatCurrency(profit)} emphasize />
        <Text style={styles.hint}>Cost is locked to each item's purchase price at the time of this sale.</Text>
      </Card>

      <Button label="View Sales Bill" onPress={() => navigation.navigate('InvoicePreview', { saleId })} style={styles.billButton} />

      {!isVoid ? (
        <Button label="Void Sale" variant="danger" onPress={() => setVoidModalVisible(true)} style={styles.voidButton} />
      ) : null}

      <FormModal
        visible={editingLine != null}
        title="Edit Quantity"
        onClose={() => setEditingLine(null)}
        onSubmit={handleSubmitEdit}
        submitDisabled={!editQuantity.trim() || Number(editQuantity) <= 0}
        submitting={editSubmitting}
      >
        {editError ? <Text style={styles.modalError}>{editError}</Text> : null}
        <Input label="Quantity" keyboardType="decimal-pad" value={editQuantity} onChangeText={setEditQuantity} autoFocus />
      </FormModal>

      <FormModal
        visible={returningLine != null}
        title="Return Item"
        onClose={() => setReturningLine(null)}
        onSubmit={handleSubmitReturn}
        submitLabel="Return"
        submitDisabled={
          !returnQuantity.trim() || Number(returnQuantity) <= 0 || (returningLine != null && Number(returnQuantity) > returningLine.quantity)
        }
        submitting={returnSubmitting}
      >
        <Text style={styles.voidWarning}>
          This adds the returned quantity back to stock and reduces this invoice's total. Any refund owed is recorded separately as a
          payment.
        </Text>
        {returnError ? <Text style={styles.modalError}>{returnError}</Text> : null}
        <Input label="Quantity to Return" keyboardType="decimal-pad" value={returnQuantity} onChangeText={setReturnQuantity} autoFocus />
        <Input label="Reason" placeholder="e.g. Damaged item" value={returnReason} onChangeText={setReturnReason} />
      </FormModal>

      <FormModal
        visible={voidModalVisible}
        title="Void Sale"
        onClose={() => setVoidModalVisible(false)}
        onSubmit={handleVoid}
        submitLabel="Void"
        submitting={voidSubmitting}
      >
        <Text style={styles.voidWarning}>
          This will return the stock sold in this invoice and reverse any linked customer payment. This cannot be undone.
        </Text>
        {voidError ? <Text style={styles.modalError}>{voidError}</Text> : null}
        <Input label="Reason" placeholder="e.g. Customer cancelled" value={voidReason} onChangeText={setVoidReason} autoFocus />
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
  spacer: { height: spacing.sm },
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
  lineActions: { flexDirection: 'row', gap: spacing.md },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  rowValueEmphasis: { ...typography.cardValue, color: colors.primary },
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.lg },
  billButton: { marginBottom: spacing.md },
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

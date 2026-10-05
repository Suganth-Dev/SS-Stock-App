import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { DatePickerField } from '../../components/DatePickerField';
import { itemService } from '../../services/itemService';
import { stockService } from '../../services/stockService';
import { notificationService } from '../../services/notificationService';
import { useNotificationStore } from '../../store/notificationStore';
import { colors, spacing, typography } from '../../theme';
import type { StockStackParamList } from '../../navigation/StockStack';
import type { Item } from '../../db/repositories/itemRepository';

type Props = NativeStackScreenProps<StockStackParamList, 'StockIn'>;

export function StockInScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<StockStackParamList>>();
  const { itemId } = route.params;
  const setUnreadCount = useNotificationStore((s) => s.setUnreadCount);

  const [item, setItem] = useState<Item | null>(null);
  const [availableStock, setAvailableStock] = useState(0);
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [reason, setReason] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [showExpiry, setShowExpiry] = useState(false);
  const [expiryDate, setExpiryDate] = useState(new Date());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  useEffect(() => {
    itemService.getItem(itemId).then((row) => {
      if (!row) return;
      setItem(row);
      setPrice(String(row.purchasePrice));
      navigation.setOptions({ title: `Stock In - ${row.name}` });
    });
    stockService.getCurrentStock(itemId).then(setAvailableStock);
  }, [itemId, navigation]);

  const handleSubmit = async () => {
    if (!item) return;
    setError(undefined);
    setSubmitting(true);
    try {
      await stockService.stockIn({
        companyId: item.companyId,
        itemId,
        quantity: Number(quantity),
        unitPrice: price ? Number(price) : null,
        reason: reason.trim() || null,
        batchNumber: batchNumber.trim() || null,
        expiryDate: showExpiry ? expiryDate : null,
      });
      notificationService.countUnread(item.companyId).then(setUnreadCount);
      navigation.goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const quantityNumber = Number(quantity);
  const canSubmit = quantity.trim() !== '' && Number.isFinite(quantityNumber) && quantityNumber > 0;

  return (
    <Screen>
      <Card style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>Available Stock</Text>
          <Text style={styles.value}>{availableStock}</Text>
        </View>
      </Card>

      <Card style={styles.card}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Input label="Quantity to Add" keyboardType="decimal-pad" value={quantity} onChangeText={setQuantity} autoFocus />
        <Input label="Purchase Price" keyboardType="decimal-pad" value={price} onChangeText={setPrice} />
        <Input label="Remark (optional)" placeholder="Add note / description" value={reason} onChangeText={setReason} />
        <Input label="Batch/Lot Number (optional)" value={batchNumber} onChangeText={setBatchNumber} />
        {showExpiry ? (
          <DatePickerField label="Expiry Date" value={expiryDate} onChange={setExpiryDate} />
        ) : (
          <Pressable onPress={() => setShowExpiry(true)}>
            <Text style={styles.linkText}>+ Add Expiry Date</Text>
          </Pressable>
        )}
      </Card>

      <Button label={submitting ? 'Adding…' : 'Add Stock'} onPress={handleSubmit} loading={submitting} disabled={!canSubmit} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { ...typography.body, color: colors.textSecondary },
  value: { ...typography.cardValue, color: colors.textPrimary },
  linkText: { ...typography.label, color: colors.primary, marginTop: spacing.xs, marginBottom: spacing.md },
  error: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
});

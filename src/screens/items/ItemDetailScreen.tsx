import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { FormModal } from '../../components/FormModal';
import { StatusBadge, type StatusTone } from '../../components/StatusBadge';
import { itemService } from '../../services/itemService';
import { categoryService } from '../../services/categoryService';
import { unitService } from '../../services/unitService';
import { stockService } from '../../services/stockService';
import { colors, radius, spacing, typography } from '../../theme';
import type { ItemsStackParamList } from '../../navigation/ItemsStack';
import type { Item } from '../../db/repositories/itemRepository';

type Props = NativeStackScreenProps<ItemsStackParamList, 'ItemDetail'>;

const STATE_LABEL: Record<Item['stockAlertState'], { label: string; tone: StatusTone }> = {
  NORMAL: { label: 'In Stock', tone: 'success' },
  LOW_STOCK: { label: 'Low Stock', tone: 'warning' },
  OUT_OF_STOCK: { label: 'Out of Stock', tone: 'danger' },
};

export function ItemDetailScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<ItemsStackParamList>>();
  const { itemId } = route.params;

  const [item, setItem] = useState<Item | null>(null);
  const [categoryName, setCategoryName] = useState<string | null>(null);
  const [unitLabel, setUnitLabel] = useState<string>('');
  const [currentStock, setCurrentStock] = useState(0);

  const [transferVisible, setTransferVisible] = useState(false);
  const [transferLocation, setTransferLocation] = useState('');
  const [transferNote, setTransferNote] = useState('');
  const [transferSubmitting, setTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState<string | undefined>();

  const load = useCallback(async () => {
    const row = await itemService.getItem(itemId);
    if (!row) return;
    setItem(row);
    if (row.categoryId != null) {
      const categories = await categoryService.listCategories(row.companyId);
      setCategoryName(categories.find((c) => c.id === row.categoryId)?.name ?? null);
    } else {
      setCategoryName(null);
    }
    const units = await unitService.listUnits(row.companyId);
    const primary = units.find((u) => u.id === row.primaryUnitId);
    setUnitLabel(primary ? primary.name : '');
    const stock = await stockService.getCurrentStock(itemId);
    setCurrentStock(stock);
  }, [itemId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  useEffect(() => {
    if (route.params.openTransfer) {
      openTransfer();
      navigation.setParams({ openTransfer: undefined });
    }
  }, [route.params.openTransfer]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerActions}>
          <Pressable hitSlop={8} onPress={() => navigation.navigate('ItemsList')} style={styles.headerButton}>
            <Ionicons name="list-outline" size={22} color="#fff" />
          </Pressable>
          <Pressable hitSlop={8} onPress={() => navigation.navigate('AddItem')} style={styles.headerButton}>
            <Ionicons name="add" size={24} color="#fff" />
          </Pressable>
        </View>
      ),
    });
  }, [navigation]);

  const openTransfer = () => {
    setTransferLocation(item?.location ?? '');
    setTransferNote('');
    setTransferError(undefined);
    setTransferVisible(true);
  };

  const handleSubmitTransfer = async () => {
    setTransferError(undefined);
    setTransferSubmitting(true);
    try {
      await itemService.transferLocation(itemId, transferLocation, transferNote.trim() || null);
      setTransferVisible(false);
      load();
    } catch (e) {
      setTransferError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setTransferSubmitting(false);
    }
  };

  if (!item) {
    return (
      <Screen>
        <Text style={styles.loading}>Loading…</Text>
      </Screen>
    );
  }

  const status = STATE_LABEL[item.stockAlertState];

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.photo}>
          {item.imageUri ? (
            <Image source={{ uri: item.imageUri }} style={styles.photoImage} />
          ) : (
            <Ionicons name="image-outline" size={32} color={colors.textMuted} />
          )}
        </View>
        <View style={styles.headerText}>
          <Text style={typography.h2}>{item.name}</Text>
          {categoryName ? <Text style={styles.subtitle}>{categoryName}</Text> : null}
          <StatusBadge label={status.label} tone={status.tone} />
        </View>
      </View>

      <Card style={styles.card}>
        <Text style={typography.h3}>Pricing</Text>
        <View style={styles.spacer} />
        <Row label="Purchase Price" value={`₹${item.purchasePrice.toFixed(2)}`} />
        {item.mrp != null ? <Row label="MRP" value={`₹${item.mrp.toFixed(2)}`} /> : null}
        <Row label="Selling Price" value={`₹${item.sellingPrice.toFixed(2)}`} />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Stock</Text>
        <View style={styles.spacer} />
        <Row label="Current Stock" value={`${currentStock} ${unitLabel}`} />
        <Row label="Stock Value" value={`₹${(currentStock * item.purchasePrice).toFixed(2)}`} />
        <Row label="Opening Stock" value={`${item.openingStock} ${unitLabel}`} />
        <Row label="Stock Alert Level" value={item.lowStockAlertEnabled ? String(item.lowStockThreshold) : 'Disabled'} />
        {item.location ? <Row label="Location" value={item.location} /> : null}
        <Button
          label="View Stock History"
          variant="ghost"
          onPress={() =>
            (navigation as any).navigate('Stock', { screen: 'StockHistory', params: { itemId: item.id } })
          }
          style={styles.stockHistoryButton}
        />
        <Button label="Transfer Location" variant="ghost" onPress={openTransfer} style={styles.stockHistoryButton} />
      </Card>

      {item.barcode || item.hsnCode || item.gstRate != null ? (
        <Card style={styles.card}>
          <Text style={typography.h3}>Other Details</Text>
          <View style={styles.spacer} />
          {item.barcode ? <Row label="Barcode" value={item.barcode} /> : null}
          {item.hsnCode ? <Row label="HSN Code" value={item.hsnCode} /> : null}
          {item.gstRate != null ? <Row label="GST Rate" value={`${item.gstRate}%`} /> : null}
        </Card>
      ) : null}

      <Button
        label="View Activity History"
        variant="ghost"
        onPress={() => navigation.navigate('ItemActivity', { itemId: item.id })}
        style={styles.activityButton}
      />

      <Button label="Edit Item" onPress={() => navigation.navigate('EditItem', { itemId: item.id })} style={styles.editButton} />

      <FormModal
        visible={transferVisible}
        title="Transfer Location"
        onClose={() => setTransferVisible(false)}
        onSubmit={handleSubmitTransfer}
        submitLabel="Transfer"
        submitDisabled={!transferLocation.trim()}
        submitting={transferSubmitting}
      >
        {transferError ? <Text style={styles.transferError}>{transferError}</Text> : null}
        <Input label="New Location" placeholder="e.g. Warehouse B" value={transferLocation} onChangeText={setTransferLocation} autoFocus />
        <Input label="Note (optional)" placeholder="e.g. 20 units moved" value={transferNote} onChangeText={setTransferNote} />
      </FormModal>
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
  loading: { ...typography.body, color: colors.textSecondary },
  headerActions: { flexDirection: 'row', gap: spacing.md, marginRight: spacing.sm },
  headerButton: { padding: spacing.xs },
  header: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  photo: {
    width: 88,
    height: 88,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImage: { width: '100%', height: '100%' },
  headerText: { flex: 1, justifyContent: 'center', gap: spacing.xs },
  subtitle: { ...typography.body, color: colors.textSecondary },
  card: { marginBottom: spacing.lg },
  spacer: { height: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  stockHistoryButton: { marginTop: spacing.sm },
  activityButton: { marginBottom: spacing.md },
  editButton: { marginBottom: spacing.xl },
  transferError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
});

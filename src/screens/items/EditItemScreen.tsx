import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { ItemFormFields, UNSET_ID, type ItemFormState } from './ItemFormFields';
import { itemService } from '../../services/itemService';
import { imageService } from '../../services/imageService';
import { colors, spacing, typography } from '../../theme';
import type { ItemsStackParamList } from '../../navigation/ItemsStack';
import type { Item } from '../../db/repositories/itemRepository';

type Props = NativeStackScreenProps<ItemsStackParamList, 'EditItem'>;

function toFormState(item: Item): ItemFormState {
  return {
    name: item.name,
    categoryId: item.categoryId ?? UNSET_ID,
    imageUri: item.imageUri,
    purchasePrice: String(item.purchasePrice),
    mrp: item.mrp != null ? String(item.mrp) : '',
    sellingPrice: String(item.sellingPrice),
    primaryUnitId: item.primaryUnitId ?? UNSET_ID,
    secondaryUnitId: item.secondaryUnitId ?? UNSET_ID,
    secondaryUnitConversion: item.secondaryUnitConversion != null ? String(item.secondaryUnitConversion) : '',
    barcode: item.barcode ?? '',
    hsnCode: item.hsnCode ?? '',
    gstRate: item.gstRate != null ? String(item.gstRate) : '',
    lowStockThreshold: String(item.lowStockThreshold),
    lowStockAlertEnabled: item.lowStockAlertEnabled,
    location: item.location ?? '',
  };
}

export function EditItemScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<ItemsStackParamList>>();
  const { itemId } = route.params;

  const [companyId, setCompanyId] = useState<number | null>(null);
  const [form, setForm] = useState<ItemFormState | null>(null);
  const [originalImageUri, setOriginalImageUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | undefined>();

  useEffect(() => {
    itemService.getItem(itemId).then((item) => {
      if (!item) return;
      setCompanyId(item.companyId);
      setForm(toFormState(item));
      setOriginalImageUri(item.imageUri);
    });
  }, [itemId]);

  if (!form || companyId == null) {
    return (
      <Screen>
        <Text style={styles.loading}>Loading…</Text>
      </Screen>
    );
  }

  const handleChange = (patch: Partial<ItemFormState>) => setForm((prev) => (prev ? { ...prev, ...patch } : prev));

  const handleSave = async () => {
    setFormError(undefined);
    setSubmitting(true);
    try {
      await itemService.updateItem(itemId, {
        name: form.name,
        categoryId: form.categoryId === UNSET_ID ? null : form.categoryId,
        imageUri: form.imageUri,
        purchasePrice: Number(form.purchasePrice) || 0,
        mrp: form.mrp ? Number(form.mrp) : null,
        sellingPrice: Number(form.sellingPrice) || 0,
        primaryUnitId: form.primaryUnitId,
        secondaryUnitId: form.secondaryUnitId === UNSET_ID ? null : form.secondaryUnitId,
        secondaryUnitConversion: form.secondaryUnitConversion ? Number(form.secondaryUnitConversion) : null,
        barcode: form.barcode,
        hsnCode: form.hsnCode,
        gstRate: form.gstRate ? Number(form.gstRate) : null,
        lowStockThreshold: Number(form.lowStockThreshold) || 0,
        lowStockAlertEnabled: form.lowStockAlertEnabled,
        location: form.location,
      });
      // The old image file is only removed after a successful save, and only if it was actually replaced.
      if (originalImageUri && originalImageUri !== form.imageUri) {
        await imageService.deleteImage(originalImageUri);
      }
      navigation.goBack();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchive = () => {
    Alert.alert('Archive this item?', `"${form.name}" will be hidden from your item list. Its sales history is kept.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        style: 'destructive',
        onPress: async () => {
          await itemService.archiveItem(itemId);
          navigation.popToTop();
        },
      },
    ]);
  };

  return (
    <Screen>
      {formError ? <Text style={styles.formError}>{formError}</Text> : null}

      <ItemFormFields companyId={companyId} value={form} onChange={handleChange} />

      <Button label={submitting ? 'Saving…' : 'Save Changes'} onPress={handleSave} loading={submitting} disabled={!form.name.trim()} />

      <Button label="Archive Item" variant="danger" onPress={handleArchive} style={styles.archiveButton} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { ...typography.body, color: colors.textSecondary },
  archiveButton: { marginTop: spacing.md },
  formError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
});

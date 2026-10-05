import React, { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { ItemFormFields, UNSET_ID, createEmptyItemForm, type ItemFormState } from './ItemFormFields';
import { itemService } from '../../services/itemService';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, spacing, typography } from '../../theme';
import type { ItemsStackParamList } from '../../navigation/ItemsStack';

type Props = NativeStackScreenProps<ItemsStackParamList, 'AddItem'>;

export function AddItemScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<ItemsStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [form, setForm] = useState<ItemFormState>(() => {
    const base = createEmptyItemForm(2);
    return route.params?.prefillBarcode ? { ...base, barcode: route.params.prefillBarcode } : base;
  });
  const [openingStock, setOpeningStock] = useState('0');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | undefined>();

  useEffect(() => {
    companyService.getCompany(companyId).then((company) => {
      if (company) {
        setForm((prev) => ({
          ...prev,
          lowStockThreshold: String(company.defaultLowStockThreshold),
          gstRate: company.defaultGstRate != null ? String(company.defaultGstRate) : prev.gstRate,
        }));
      }
    });
  }, [companyId]);

  const handleChange = (patch: Partial<ItemFormState>) => setForm((prev) => ({ ...prev, ...patch }));

  const handleSave = async () => {
    setFormError(undefined);
    setSubmitting(true);
    try {
      const item = await itemService.createItem(companyId, {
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
        openingStock: Number(openingStock) || 0,
      });
      if (route.params?.onboarding) {
        navigation.goBack();
      } else {
        navigation.replace('ItemDetail', { itemId: item.id });
      }
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      {formError ? <Text style={styles.formError}>{formError}</Text> : null}

      <ItemFormFields companyId={companyId} value={form} onChange={handleChange} />

      <Card style={styles.card}>
        <Text style={typography.h3}>Opening Stock</Text>
        <Text style={styles.hint}>How much of this item you already have on hand today.</Text>
        <Input label="Opening Stock" keyboardType="decimal-pad" value={openingStock} onChangeText={setOpeningStock} />
      </Card>

      <Button label={submitting ? 'Saving…' : 'Save Item'} onPress={handleSave} loading={submitting} disabled={!form.name.trim()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs, marginBottom: spacing.md },
  formError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
});

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Select, type SelectOption } from '../../components/Select';
import { QuickAddCategoryModal } from '../../components/QuickAddCategoryModal';
import { categoryService } from '../../services/categoryService';
import { unitService } from '../../services/unitService';
import { imageService } from '../../services/imageService';
import { colors, radius, spacing, typography } from '../../theme';
import type { Category } from '../../db/repositories/categoryRepository';
import type { Unit } from '../../db/repositories/unitRepository';

export const UNSET_ID = -1;

export interface ItemFormState {
  name: string;
  categoryId: number;
  imageUri: string | null;
  purchasePrice: string;
  mrp: string;
  sellingPrice: string;
  primaryUnitId: number;
  secondaryUnitId: number;
  secondaryUnitConversion: string;
  barcode: string;
  hsnCode: string;
  gstRate: string;
  lowStockThreshold: string;
  lowStockAlertEnabled: boolean;
  location: string;
}

export function createEmptyItemForm(defaultLowStockThreshold: number): ItemFormState {
  return {
    name: '',
    categoryId: UNSET_ID,
    imageUri: null,
    purchasePrice: '',
    mrp: '',
    sellingPrice: '',
    primaryUnitId: UNSET_ID,
    secondaryUnitId: UNSET_ID,
    secondaryUnitConversion: '',
    barcode: '',
    hsnCode: '',
    gstRate: '',
    lowStockThreshold: String(defaultLowStockThreshold),
    lowStockAlertEnabled: true,
    location: '',
  };
}

interface ItemFormFieldsProps {
  companyId: number;
  value: ItemFormState;
  onChange: (patch: Partial<ItemFormState>) => void;
  errors?: Partial<Record<'name' | 'purchasePrice' | 'sellingPrice' | 'primaryUnitId', string>>;
}

export function ItemFormFields({ companyId, value, onChange, errors }: ItemFormFieldsProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [showSecondaryUnit, setShowSecondaryUnit] = useState(value.secondaryUnitId !== UNSET_ID);
  const [showTaxDetails, setShowTaxDetails] = useState(Boolean(value.hsnCode || value.gstRate));
  const [imageBusy, setImageBusy] = useState(false);
  const [quickAddCategoryVisible, setQuickAddCategoryVisible] = useState(false);

  const load = useCallback(() => {
    categoryService.listCategories(companyId).then(setCategories);
    unitService.listUnits(companyId).then(setUnits);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Default a newly-created item to the company's first unit once units have loaded,
  // without fighting a user's already-made selection on later reloads.
  useEffect(() => {
    if (value.primaryUnitId === UNSET_ID && units.length > 0) {
      onChange({ primaryUnitId: units[0].id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [units]);

  const categoryOptions: SelectOption<number>[] = [
    { label: 'No Category', value: UNSET_ID },
    ...categories.map((c) => ({ label: c.name, value: c.id })),
  ];
  const unitOptions: SelectOption<number>[] = units.map((u) => ({
    label: u.symbol ? `${u.name} (${u.symbol})` : u.name,
    value: u.id,
  }));
  const secondaryUnitOptions: SelectOption<number>[] = [
    { label: 'None', value: UNSET_ID },
    ...units.filter((u) => u.id !== value.primaryUnitId).map((u) => ({ label: u.name, value: u.id })),
  ];

  const handlePickImage = async (source: 'camera' | 'library') => {
    setImageBusy(true);
    try {
      const uri = source === 'camera' ? await imageService.captureFromCamera() : await imageService.pickFromLibrary();
      if (uri) {
        onChange({ imageUri: uri });
      }
    } catch (e) {
      Alert.alert('Could not set photo', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setImageBusy(false);
    }
  };

  const handleChooseImage = () => {
    Alert.alert('Item Photo', undefined, [
      { text: 'Take Photo', onPress: () => handlePickImage('camera') },
      { text: 'Choose from Library', onPress: () => handlePickImage('library') },
      ...(value.imageUri
        ? [{ text: 'Remove Photo', style: 'destructive' as const, onPress: () => onChange({ imageUri: null }) }]
        : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  return (
    <>
      <Card style={styles.card}>
        <View style={styles.photoRow}>
          <Pressable style={styles.photo} onPress={handleChooseImage} disabled={imageBusy}>
            {value.imageUri ? (
              <Image source={{ uri: value.imageUri }} style={styles.photoImage} />
            ) : (
              <Ionicons name="camera-outline" size={28} color={colors.textMuted} />
            )}
          </Pressable>
          <View style={styles.nameField}>
            <Input
              label="Item name"
              placeholder="e.g. gkon v8"
              value={value.name}
              onChangeText={(name) => onChange({ name })}
              error={errors?.name}
            />
          </View>
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Pricing</Text>
        <View style={styles.spacer} />
        <View style={styles.row}>
          <View style={styles.half}>
            <Input
              label="Purchase Price"
              keyboardType="decimal-pad"
              value={value.purchasePrice}
              onChangeText={(purchasePrice) => onChange({ purchasePrice })}
              error={errors?.purchasePrice}
            />
          </View>
          <View style={styles.half}>
            <Input label="MRP" keyboardType="decimal-pad" value={value.mrp} onChangeText={(mrp) => onChange({ mrp })} />
          </View>
        </View>
        <Input
          label="Selling Price"
          keyboardType="decimal-pad"
          value={value.sellingPrice}
          onChangeText={(sellingPrice) => onChange({ sellingPrice })}
          error={errors?.sellingPrice}
        />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Unit</Text>
        <View style={styles.spacer} />
        <Select
          label="Primary unit"
          value={value.primaryUnitId}
          options={unitOptions}
          onChange={(primaryUnitId) => onChange({ primaryUnitId })}
          error={errors?.primaryUnitId}
          placeholder="Select a unit"
        />
        {showSecondaryUnit ? (
          <>
            <Select
              label="Secondary unit"
              value={value.secondaryUnitId}
              options={secondaryUnitOptions}
              onChange={(secondaryUnitId) => onChange({ secondaryUnitId })}
            />
            {value.secondaryUnitId !== UNSET_ID ? (
              <Input
                label={`1 ${secondaryUnitOptions.find((u) => u.value === value.secondaryUnitId)?.label ?? 'secondary unit'} = how many ${unitOptions.find((u) => u.value === value.primaryUnitId)?.label ?? 'primary units'}?`}
                keyboardType="decimal-pad"
                placeholder="e.g. 12"
                value={value.secondaryUnitConversion}
                onChangeText={(secondaryUnitConversion) => onChange({ secondaryUnitConversion })}
              />
            ) : null}
          </>
        ) : (
          <Pressable onPress={() => setShowSecondaryUnit(true)}>
            <Text style={styles.linkText}>+ Add Secondary Unit</Text>
          </Pressable>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Category & Barcode</Text>
        <View style={styles.spacer} />
        <Select
          label="Category"
          value={value.categoryId}
          options={categoryOptions}
          onChange={(categoryId) => onChange({ categoryId })}
          searchable
          addNewLabel="+ Add New Category"
          onAddNew={() => setQuickAddCategoryVisible(true)}
        />
        <Input label="Barcode / Item Code (optional)" value={value.barcode} onChangeText={(barcode) => onChange({ barcode })} />
        <Input
          label="Item Location (optional)"
          placeholder="e.g. 1st Rack"
          value={value.location}
          onChangeText={(location) => onChange({ location })}
        />
        {showTaxDetails ? (
          <View style={styles.row}>
            <View style={styles.half}>
              <Input label="HSN Code" value={value.hsnCode} onChangeText={(hsnCode) => onChange({ hsnCode })} />
            </View>
            <View style={styles.half}>
              <Input
                label="GST Rate %"
                keyboardType="decimal-pad"
                value={value.gstRate}
                onChangeText={(gstRate) => onChange({ gstRate })}
              />
            </View>
          </View>
        ) : (
          <Pressable onPress={() => setShowTaxDetails(true)}>
            <Text style={styles.linkText}>+ Add HSN & GST Details</Text>
          </Pressable>
        )}
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Stock Alert</Text>
        <Text style={styles.hint}>Get notified when stock drops to this level or below.</Text>
        <View style={styles.spacer} />
        <View style={styles.alertRow}>
          <View style={styles.alertInput}>
            <Input
              label="Stock Alert Level"
              keyboardType="number-pad"
              value={value.lowStockThreshold}
              onChangeText={(lowStockThreshold) => onChange({ lowStockThreshold })}
            />
          </View>
          <View style={styles.switchColumn}>
            <Text style={styles.switchLabel}>Enabled</Text>
            <Switch
              value={value.lowStockAlertEnabled}
              onValueChange={(lowStockAlertEnabled) => onChange({ lowStockAlertEnabled })}
              trackColor={{ true: colors.primary, false: undefined }}
            />
          </View>
        </View>
      </Card>

      <QuickAddCategoryModal
        visible={quickAddCategoryVisible}
        companyId={companyId}
        onClose={() => setQuickAddCategoryVisible(false)}
        onCreated={(category) => {
          setQuickAddCategoryVisible(false);
          onChange({ categoryId: category.id });
          load();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  spacer: { height: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  photoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  photo: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoImage: { width: '100%', height: '100%' },
  nameField: { flex: 1 },
  linkText: { ...typography.label, color: colors.primary, marginTop: spacing.xs },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  alertInput: { flex: 1 },
  switchColumn: { alignItems: 'center', gap: spacing.xs },
  switchLabel: { ...typography.caption, color: colors.textSecondary },
});

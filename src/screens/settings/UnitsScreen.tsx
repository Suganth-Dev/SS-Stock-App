import React, { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { FormModal } from '../../components/FormModal';
import { STANDARD_UNIT_SUGGESTIONS, unitService } from '../../services/unitService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { Unit } from '../../db/repositories/unitRepository';

export function UnitsScreen() {
  const activeCompanyId = useCompanyStore((s) => s.activeCompanyId) as number;
  const [units, setUnits] = useState<Unit[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(() => {
    unitService.listUnits(activeCompanyId).then(setUnits);
  }, [activeCompanyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const existingNames = useMemo(() => new Set(units.map((unit) => unit.name.toLowerCase())), [units]);
  const suggestions = useMemo(
    () => STANDARD_UNIT_SUGGESTIONS.filter((suggestion) => !existingNames.has(suggestion.toLowerCase())),
    [existingNames],
  );

  const handleQuickAdd = async (suggestion: string) => {
    await unitService.addStandardUnit(activeCompanyId, suggestion);
    load();
  };

  const openCustomAdd = () => {
    setName('');
    setSymbol('');
    setError(undefined);
    setModalVisible(true);
  };

  const handleSubmit = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      await unitService.addCustomUnit(activeCompanyId, name, symbol);
      setModalVisible(false);
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = (unit: Unit) => {
    Alert.alert('Delete unit?', `"${unit.name}" will be removed.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await unitService.deleteUnit(unit.id);
            load();
          } catch (e) {
            Alert.alert('Could not delete', e instanceof Error ? e.message : 'Something went wrong');
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      <Text style={typography.h3}>Your Units</Text>
      <View style={styles.spacerSm} />
      {units.length === 0 ? (
        <Text style={styles.empty}>No units yet — add one below.</Text>
      ) : (
        units.map((unit) => (
          <View key={unit.id} style={styles.row}>
            <Text style={[typography.body, styles.rowLabel]}>
              {unit.name}
              {unit.symbol ? ` (${unit.symbol})` : ''}
            </Text>
            <Pressable hitSlop={8} onPress={() => handleDelete(unit)} style={styles.iconButton}>
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
            </Pressable>
          </View>
        ))
      )}

      <View style={styles.spacerLg} />
      <Text style={typography.h3}>Quick Add</Text>
      <View style={styles.spacerSm} />
      <View style={styles.chipWrap}>
        {suggestions.map((suggestion) => (
          <Pressable key={suggestion} style={styles.chip} onPress={() => handleQuickAdd(suggestion)}>
            <Text style={styles.chipText}>{suggestion}</Text>
          </Pressable>
        ))}
      </View>

      <Button label="Add Custom Unit" variant="ghost" onPress={openCustomAdd} style={styles.addButton} />

      <FormModal
        visible={modalVisible}
        title="Add Custom Unit"
        onClose={() => setModalVisible(false)}
        onSubmit={handleSubmit}
        submitDisabled={!name.trim()}
        submitting={submitting}
      >
        <Input label="Unit name" placeholder="e.g. Carton" value={name} onChangeText={setName} error={error} autoFocus />
        <Input label="Symbol (optional)" placeholder="e.g. ctn" value={symbol} onChangeText={setSymbol} />
      </FormModal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  rowLabel: { flex: 1, color: colors.textPrimary },
  iconButton: { padding: spacing.xs },
  empty: { ...typography.body, color: colors.textSecondary },
  spacerSm: { height: spacing.sm },
  spacerLg: { height: spacing.lg },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  chipText: { ...typography.body, color: colors.textPrimary },
  addButton: { marginTop: spacing.lg },
});

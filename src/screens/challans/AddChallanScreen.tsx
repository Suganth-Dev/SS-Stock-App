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
import { partyService } from '../../services/partyService';
import { itemService } from '../../services/itemService';
import { deliveryChallanService, type ChallanLineInput } from '../../services/deliveryChallanService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { Party } from '../../db/repositories/partyRepository';
import type { Item } from '../../db/repositories/itemRepository';

const NO_PARTY = -1;

interface DraftLine {
  key: string;
  itemId: number;
  itemName: string;
  quantity: number;
}

export function AddChallanScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [parties, setParties] = useState<Party[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [partyId, setPartyId] = useState<number>(NO_PARTY);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const [lineModalVisible, setLineModalVisible] = useState(false);
  const [lineItemId, setLineItemId] = useState<number>(NO_PARTY);
  const [lineQuantity, setLineQuantity] = useState('1');
  const [quickAddPartyVisible, setQuickAddPartyVisible] = useState(false);
  const [staleFormNotice, setStaleFormNotice] = useState<string | undefined>();

  // See AddSaleScreen.tsx for the full rationale.
  const previousCompanyIdRef = useRef(companyId);
  useEffect(() => {
    if (previousCompanyIdRef.current !== companyId) {
      previousCompanyIdRef.current = companyId;
      const hadSelections = partyId !== NO_PARTY || lines.length > 0;
      if (hadSelections) {
        setPartyId(NO_PARTY);
        setLines([]);
        setStaleFormNotice('The active business changed, so this form was reset — please re-select the party and items.');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyId]);

  const load = useCallback(() => {
    partyService.listParties(companyId).then(setParties);
    itemService.listItems(companyId).then(setItems);
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const partyOptions: SelectOption<number>[] = [
    { label: 'No Party', value: NO_PARTY },
    ...parties.map((p) => ({ label: p.name, value: p.id })),
  ];
  const itemOptions: SelectOption<number>[] = items.map((i) => ({ label: i.name, value: i.id }));

  const openLineModal = () => {
    setLineItemId(items[0]?.id ?? NO_PARTY);
    setLineQuantity('1');
    setLineModalVisible(true);
  };

  const handleAddLine = () => {
    const selected = items.find((i) => i.id === lineItemId);
    if (!selected) return;
    setLines((prev) => [
      ...prev,
      { key: `${selected.id}-${Date.now()}`, itemId: selected.id, itemName: selected.name, quantity: Number(lineQuantity) || 0 },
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
      const challanLines: ChallanLineInput[] = lines.map((line) => ({ itemId: line.itemId, quantity: line.quantity }));
      const challan = await deliveryChallanService.createChallan(companyId, {
        partyId: partyId === NO_PARTY ? null : partyId,
        items: challanLines,
        notes: notes.trim() || null,
      });
      navigation.replace('ChallanDetail', { challanId: challan.id });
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
          label="Deliver To"
          value={partyId}
          options={partyOptions}
          onChange={setPartyId}
          searchable
          addNewLabel="+ Add New Party"
          onAddNew={() => setQuickAddPartyVisible(true)}
        />
      </Card>

      <Card style={styles.card}>
        <View style={styles.itemsHeader}>
          <Text style={typography.h3}>Items</Text>
        </View>
        <View style={styles.spacer} />
        {lines.map((line) => (
          <View key={line.key} style={styles.lineRow}>
            <View style={styles.lineText}>
              <Text style={typography.body}>{line.itemName}</Text>
              <Text style={styles.lineSubtitle}>Qty {line.quantity}</Text>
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
        <Input label="Notes (optional)" value={notes} onChangeText={setNotes} multiline />
      </Card>

      <Button label={submitting ? 'Saving…' : 'Save Challan'} onPress={handleSave} loading={submitting} disabled={lines.length === 0} />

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
      </FormModal>

      <QuickAddPartyModal
        visible={quickAddPartyVisible}
        companyId={companyId}
        type="customer"
        title="Add Party"
        onClose={() => setQuickAddPartyVisible(false)}
        onCreated={(party) => {
          setQuickAddPartyVisible(false);
          setPartyId(party.id);
          load();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  spacer: { marginTop: spacing.md },
  itemsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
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
});

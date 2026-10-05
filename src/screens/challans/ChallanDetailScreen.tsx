import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { FormModal } from '../../components/FormModal';
import { StatusBadge } from '../../components/StatusBadge';
import { deliveryChallanService } from '../../services/deliveryChallanService';
import { partyService } from '../../services/partyService';
import { itemService } from '../../services/itemService';
import { colors, radius, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { DeliveryChallan, DeliveryChallanItem } from '../../db/repositories/deliveryChallanRepository';

type Props = NativeStackScreenProps<MoreStackParamList, 'ChallanDetail'>;

interface LineDisplay extends DeliveryChallanItem {
  itemName: string;
}

export function ChallanDetailScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { challanId } = route.params;

  const [challan, setChallan] = useState<DeliveryChallan | null>(null);
  const [lines, setLines] = useState<LineDisplay[]>([]);
  const [partyName, setPartyName] = useState<string | null>(null);

  const [voidModalVisible, setVoidModalVisible] = useState(false);
  const [voidReason, setVoidReason] = useState('');
  const [voidSubmitting, setVoidSubmitting] = useState(false);
  const [voidError, setVoidError] = useState<string | undefined>();

  const load = useCallback(async () => {
    const row = await deliveryChallanService.getChallan(challanId);
    if (!row) return;
    setChallan(row);
    navigation.setOptions({ title: row.challanNumber });

    if (row.partyId != null) {
      const party = await partyService.getParty(row.partyId);
      setPartyName(party?.name ?? null);
    } else {
      setPartyName(null);
    }

    const items = await deliveryChallanService.getChallanItems(challanId);
    const withNames = await Promise.all(
      items.map(async (line) => {
        const item = await itemService.getItem(line.itemId);
        return { ...line, itemName: item?.name ?? 'Unknown item' };
      }),
    );
    setLines(withNames);
  }, [challanId, navigation]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleVoid = async () => {
    setVoidError(undefined);
    setVoidSubmitting(true);
    try {
      await deliveryChallanService.voidChallan(challanId, voidReason.trim() || 'No reason given');
      setVoidModalVisible(false);
      load();
    } catch (e) {
      setVoidError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setVoidSubmitting(false);
    }
  };

  if (!challan) {
    return (
      <Screen>
        <Text style={styles.loading}>Loading…</Text>
      </Screen>
    );
  }

  const isVoid = challan.status === 'VOID';

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={typography.h2}>{challan.challanNumber}</Text>
          <Text style={styles.subtitle}>{partyName ?? 'No Party'}</Text>
          <Text style={styles.subtitle}>{challan.challanDate.toLocaleDateString()}</Text>
        </View>
        <StatusBadge label={challan.status} tone={isVoid ? 'danger' : 'success'} />
      </View>

      {isVoid ? <Text style={styles.voidNotice}>Voided: {challan.voidReason}</Text> : null}

      <Card style={styles.card}>
        <Text style={typography.h3}>Items</Text>
        <View style={styles.spacer} />
        {lines.map((line) => (
          <View key={line.id} style={styles.lineRow}>
            <Text style={typography.body}>{line.itemName}</Text>
            <Text style={styles.lineQuantity}>
              {line.quantity} {line.unit ?? ''}
            </Text>
          </View>
        ))}
      </Card>

      {challan.notes ? (
        <Card style={styles.card}>
          <Text style={typography.h3}>Notes</Text>
          <Text style={styles.notes}>{challan.notes}</Text>
        </Card>
      ) : null}

      <Button
        label="View Challan"
        onPress={() => navigation.navigate('ChallanPreview', { challanId })}
        style={styles.previewButton}
      />

      {!isVoid ? (
        <Button label="Void Challan" variant="danger" onPress={() => setVoidModalVisible(true)} style={styles.voidButton} />
      ) : null}

      <FormModal
        visible={voidModalVisible}
        title="Void Challan"
        onClose={() => setVoidModalVisible(false)}
        onSubmit={handleVoid}
        submitLabel="Void"
        submitting={voidSubmitting}
      >
        <Text style={styles.voidWarning}>This will return the stock sent out on this challan. This cannot be undone.</Text>
        {voidError ? <Text style={styles.modalError}>{voidError}</Text> : null}
        <Input label="Reason" placeholder="e.g. Goods not delivered" value={voidReason} onChangeText={setVoidReason} autoFocus />
      </FormModal>
    </Screen>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  lineQuantity: { ...typography.body, fontWeight: '600', color: colors.textPrimary },
  notes: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  previewButton: { marginBottom: spacing.md },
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

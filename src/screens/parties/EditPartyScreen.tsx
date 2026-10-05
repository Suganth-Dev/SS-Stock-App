import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { Button } from '../../components/Button';
import { partyService } from '../../services/partyService';
import { colors, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { PartyType } from '../../db/schema';

const TYPE_OPTIONS: { label: string; value: PartyType }[] = [
  { label: 'Customer', value: 'customer' },
  { label: 'Supplier', value: 'supplier' },
  { label: 'Both', value: 'both' },
  { label: 'Transporter', value: 'transporter' },
];

type Props = NativeStackScreenProps<MoreStackParamList, 'EditParty'>;

export function EditPartyScreen({ route }: Props) {
  const { partyId } = route.params;
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [type, setType] = useState<PartyType>('customer');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const showCreditLimit = type === 'customer' || type === 'both';

  useEffect(() => {
    partyService.getParty(partyId).then((party) => {
      if (!party) return;
      setName(party.name);
      setType(party.type);
      setMobile(party.mobile ?? '');
      setAddress(party.address ?? '');
      setGstNumber(party.gstNumber ?? '');
      setCreditLimit(party.creditLimit != null ? String(party.creditLimit) : '');
      setLoading(false);
    });
  }, [partyId]);

  const handleSave = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      await partyService.updateParty(partyId, {
        name,
        type,
        mobile,
        address,
        gstNumber,
        creditLimit: showCreditLimit && creditLimit.trim() ? Number(creditLimit) : null,
      });
      navigation.goBack();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchive = () => {
    Alert.alert('Archive this party?', `"${name}" will be hidden from your party list. Its ledger history is kept.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        style: 'destructive',
        onPress: async () => {
          await partyService.archiveParty(partyId);
          navigation.popToTop();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <Screen>
        <Text style={styles.loading}>Loading…</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      {error ? <Text style={styles.formError}>{error}</Text> : null}

      <Card style={styles.card}>
        <Input label="Party name" value={name} onChangeText={setName} />
        <Select label="Type" value={type} options={TYPE_OPTIONS} onChange={setType} />
        <Input label="Mobile (optional)" keyboardType="phone-pad" value={mobile} onChangeText={setMobile} />
        <Input label="Address (optional)" value={address} onChangeText={setAddress} multiline />
        <Input label="GST Number (optional)" autoCapitalize="characters" value={gstNumber} onChangeText={setGstNumber} />
        {showCreditLimit ? (
          <Input label="Credit Limit (optional)" keyboardType="decimal-pad" value={creditLimit} onChangeText={setCreditLimit} />
        ) : null}
      </Card>

      <Button label={submitting ? 'Saving…' : 'Save Changes'} onPress={handleSave} loading={submitting} disabled={!name.trim()} />
      <Button label="Archive Party" variant="danger" onPress={handleArchive} style={styles.archiveButton} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { ...typography.body, color: colors.textSecondary },
  card: { marginBottom: spacing.lg },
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

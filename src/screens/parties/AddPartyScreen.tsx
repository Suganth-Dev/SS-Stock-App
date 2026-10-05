import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { Button } from '../../components/Button';
import { partyService } from '../../services/partyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { BalanceType, PartyType } from '../../db/schema';

const TYPE_OPTIONS: { label: string; value: PartyType }[] = [
  { label: 'Customer', value: 'customer' },
  { label: 'Supplier', value: 'supplier' },
  { label: 'Both', value: 'both' },
  { label: 'Transporter', value: 'transporter' },
];

const BALANCE_TYPE_OPTIONS: { label: string; value: BalanceType }[] = [
  { label: 'To Receive (they owe you)', value: 'receivable' },
  { label: 'To Pay (you owe them)', value: 'payable' },
];

type Props = NativeStackScreenProps<MoreStackParamList, 'AddParty'>;

export function AddPartyScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const route = useRoute<Props['route']>();
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [name, setName] = useState('');
  const [type, setType] = useState<PartyType>('customer');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [openingBalanceType, setOpeningBalanceType] = useState<BalanceType>('receivable');
  const [creditLimit, setCreditLimit] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const hasOpeningBalance = Number(openingBalance) > 0;
  const showCreditLimit = type === 'customer' || type === 'both';

  const handleSave = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      const party = await partyService.createParty(companyId, {
        name,
        type,
        mobile,
        address,
        gstNumber,
        openingBalance: Number(openingBalance) || 0,
        openingBalanceType,
        creditLimit: showCreditLimit && creditLimit.trim() ? Number(creditLimit) : null,
      });
      if (route.params?.onboarding) {
        navigation.goBack();
      } else {
        navigation.replace('PartyDetail', { partyId: party.id });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      {error ? <Text style={styles.formError}>{error}</Text> : null}

      <Card style={styles.card}>
        <Input label="Party name" placeholder="e.g. Rahul" value={name} onChangeText={setName} />
        <Select label="Type" value={type} options={TYPE_OPTIONS} onChange={setType} />
        <Input label="Mobile (optional)" keyboardType="phone-pad" value={mobile} onChangeText={setMobile} />
        <Input label="Address (optional)" value={address} onChangeText={setAddress} multiline />
        <Input label="GST Number (optional)" autoCapitalize="characters" value={gstNumber} onChangeText={setGstNumber} />
        {showCreditLimit ? (
          <Input
            label="Credit Limit (optional)"
            keyboardType="decimal-pad"
            placeholder="e.g. 10000"
            value={creditLimit}
            onChangeText={setCreditLimit}
          />
        ) : null}
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Opening Balance</Text>
        <Text style={styles.hint}>Any amount already due before you started using this app.</Text>
        <Input label="Amount" keyboardType="decimal-pad" placeholder="0" value={openingBalance} onChangeText={setOpeningBalance} />
        {hasOpeningBalance ? (
          <Select label="Balance Type" value={openingBalanceType} options={BALANCE_TYPE_OPTIONS} onChange={setOpeningBalanceType} />
        ) : null}
      </Card>

      <Button label={submitting ? 'Saving…' : 'Save Party'} onPress={handleSave} loading={submitting} disabled={!name.trim()} />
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

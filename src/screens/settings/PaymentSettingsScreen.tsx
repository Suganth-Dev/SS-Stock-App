import React, { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, spacing, typography } from '../../theme';

export function PaymentSettingsScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [cashOpeningBalance, setCashOpeningBalance] = useState('0');
  const [bankOpeningBalance, setBankOpeningBalance] = useState('0');
  const [upiOpeningBalance, setUpiOpeningBalance] = useState('0');
  const [otherOpeningBalance, setOtherOpeningBalance] = useState('0');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [saved, setSaved] = useState(false);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (!company) return;
      setCashOpeningBalance(String(company.cashOpeningBalance));
      setBankOpeningBalance(String(company.bankOpeningBalance));
      setUpiOpeningBalance(String(company.upiOpeningBalance));
      setOtherOpeningBalance(String(company.otherOpeningBalance));
    });
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handleSave = async () => {
    setError(undefined);
    setSaved(false);
    setSubmitting(true);
    try {
      await companyService.updatePaymentSettings(companyId, {
        cashOpeningBalance: Number(cashOpeningBalance) || 0,
        bankOpeningBalance: Number(bankOpeningBalance) || 0,
        upiOpeningBalance: Number(upiOpeningBalance) || 0,
        otherOpeningBalance: Number(otherOpeningBalance) || 0,
      });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={typography.h3}>Opening Balances</Text>
        <Text style={styles.hint}>
          How much cash, bank, UPI and other-mode money you already had before using this app. Every payment you record afterward moves
          these balances automatically.
        </Text>
        <Text style={styles.spacer} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {saved ? <Text style={styles.saved}>Saved.</Text> : null}
        <Input label="Cash" keyboardType="decimal-pad" value={cashOpeningBalance} onChangeText={setCashOpeningBalance} />
        <Input label="Bank" keyboardType="decimal-pad" value={bankOpeningBalance} onChangeText={setBankOpeningBalance} />
        <Input label="UPI" keyboardType="decimal-pad" value={upiOpeningBalance} onChangeText={setUpiOpeningBalance} />
        <Input label="Other (Card / Misc.)" keyboardType="decimal-pad" value={otherOpeningBalance} onChangeText={setOtherOpeningBalance} />
        <Button label={submitting ? 'Saving…' : 'Save'} onPress={handleSave} loading={submitting} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  spacer: { marginBottom: spacing.sm },
  error: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  saved: { ...typography.body, color: colors.success, marginBottom: spacing.md },
});

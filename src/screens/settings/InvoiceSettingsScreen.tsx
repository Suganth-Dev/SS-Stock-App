import React, { useCallback, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { companyService, type InvoiceSettingsInput } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, spacing, typography } from '../../theme';

export function InvoiceSettingsScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [invoiceNextNumber, setInvoiceNextNumber] = useState('1');
  const [showGst, setShowGst] = useState(true);
  const [showHsn, setShowHsn] = useState(true);
  const [showMrp, setShowMrp] = useState(false);
  const [showCustomerAddress, setShowCustomerAddress] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [footerMessage, setFooterMessage] = useState('Thank You For Your Business!');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((row) => {
      if (!row) return;
      setInvoicePrefix(row.invoicePrefix);
      setInvoiceNextNumber(String(row.invoiceNextNumber));
      setShowGst(row.invoiceShowGst);
      setShowHsn(row.invoiceShowHsn);
      setShowMrp(row.invoiceShowMrp);
      setShowCustomerAddress(row.invoiceShowCustomerAddress);
      setShowSignature(row.invoiceShowSignature);
      setFooterMessage(row.invoiceFooterMessage);
    });
  }, [companyId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const buildPayload = (overrides: Partial<InvoiceSettingsInput>): InvoiceSettingsInput => ({
    invoicePrefix,
    invoiceNextNumber: Number(invoiceNextNumber) || 1,
    invoiceShowGst: showGst,
    invoiceShowHsn: showHsn,
    invoiceShowMrp: showMrp,
    invoiceShowCustomerAddress: showCustomerAddress,
    invoiceShowSignature: showSignature,
    invoiceFooterMessage: footerMessage,
    ...overrides,
  });

  const persistToggle = async (overrides: Partial<InvoiceSettingsInput>) => {
    await companyService.updateInvoiceSettings(companyId, buildPayload(overrides));
  };

  const handleSaveNumbering = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      await companyService.updateInvoiceSettings(companyId, buildPayload({}));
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
        <Text style={typography.h3}>Invoice Numbering</Text>
        <View style={styles.spacer} />
        <Input label="Invoice Prefix" autoCapitalize="characters" value={invoicePrefix} onChangeText={setInvoicePrefix} />
        <Input label="Next Invoice Number" keyboardType="number-pad" value={invoiceNextNumber} onChangeText={setInvoiceNextNumber} />
        <Button label={submitting ? 'Saving…' : 'Save'} variant="ghost" onPress={handleSaveNumbering} loading={submitting} />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>What to Show</Text>
        <View style={styles.spacer} />
        <SettingRow label="Show GST" value={showGst} onChange={(v) => { setShowGst(v); persistToggle({ invoiceShowGst: v }); }} />
        <SettingRow label="Show HSN" value={showHsn} onChange={(v) => { setShowHsn(v); persistToggle({ invoiceShowHsn: v }); }} />
        <SettingRow label="Show MRP" value={showMrp} onChange={(v) => { setShowMrp(v); persistToggle({ invoiceShowMrp: v }); }} />
        <SettingRow
          label="Show Customer Address"
          value={showCustomerAddress}
          onChange={(v) => { setShowCustomerAddress(v); persistToggle({ invoiceShowCustomerAddress: v }); }}
        />
        <SettingRow
          label="Show Signature Boxes"
          value={showSignature}
          onChange={(v) => { setShowSignature(v); persistToggle({ invoiceShowSignature: v }); }}
          last
        />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Footer Message</Text>
        <View style={styles.spacer} />
        <Input
          value={footerMessage}
          onChangeText={setFooterMessage}
          onBlur={() => persistToggle({ invoiceFooterMessage: footerMessage })}
        />
      </Card>
    </Screen>
  );
}

function SettingRow({ label, value, onChange, last }: { label: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={typography.body}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: undefined }} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  spacer: { height: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  formError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
});

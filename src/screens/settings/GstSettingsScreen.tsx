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

export function GstSettingsScreen() {
  const companyId = useCompanyStore((s) => s.activeCompanyId) as number;

  const [gstNumber, setGstNumber] = useState('');
  const [defaultGstRate, setDefaultGstRate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [saved, setSaved] = useState(false);

  const load = useCallback(() => {
    companyService.getCompany(companyId).then((company) => {
      if (!company) return;
      setGstNumber(company.gstNumber ?? '');
      setDefaultGstRate(company.defaultGstRate != null ? String(company.defaultGstRate) : '');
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
      await companyService.updateGstSettings(companyId, {
        gstNumber,
        defaultGstRate: defaultGstRate.trim() ? Number(defaultGstRate) : null,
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
        <Text style={typography.h3}>GST Details</Text>
        <Text style={styles.hint}>Your GSTIN prints on invoices and reports when "Show GST" is enabled in Invoice Settings.</Text>
        <Text style={styles.spacer} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {saved ? <Text style={styles.saved}>Saved.</Text> : null}
        <Input label="GST Number" autoCapitalize="characters" value={gstNumber} onChangeText={setGstNumber} />
        <Input
          label="Default GST Rate % (optional)"
          keyboardType="decimal-pad"
          placeholder="e.g. 18"
          value={defaultGstRate}
          onChangeText={setDefaultGstRate}
        />
        <Text style={styles.hint}>Pre-fills the GST Rate field when you add a new item — each item can still override it.</Text>
        <Button label={submitting ? 'Saving…' : 'Save'} onPress={handleSave} loading={submitting} style={styles.saveButton} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  spacer: { marginBottom: spacing.sm },
  saveButton: { marginTop: spacing.md },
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

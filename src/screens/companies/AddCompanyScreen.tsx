import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { companyService } from '../../services/companyService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, spacing, typography } from '../../theme';

export function AddCompanyScreen() {
  const navigation = useNavigation();
  const activeCompanyId = useCompanyStore((s) => s.activeCompanyId);
  const setActiveCompanyId = useCompanyStore((s) => s.setActiveCompanyId);

  const [name, setName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const isFirstCompany = activeCompanyId == null;

  const handleCreate = async () => {
    setError(undefined);
    setSubmitting(true);
    try {
      const company = await companyService.createCompany({ name, businessType, phone });
      setActiveCompanyId(company.id);
      if (isFirstCompany) {
        (navigation as any).replace('SetupChecklist');
      } else {
        // Jump straight into the newly created business rather than just going back — creating
        // a business should feel like immediately switching into it, not a no-op.
        (navigation as any).navigate('Home');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <View style={{ marginBottom: spacing.lg }}>
        <Text style={typography.h2}>{isFirstCompany ? 'Add your first business' : 'Add a new business'}</Text>
        <Text style={{ color: colors.textSecondary, marginTop: spacing.xs }}>
          Every item, sale, stock ledger and report stays completely separate per business.
        </Text>
      </View>
      <Card>
        <Input label="Business name" placeholder="e.g. SS Mobiles" value={name} onChangeText={setName} error={error} />
        <Input
          label="Business type (optional)"
          placeholder="e.g. Mobile Shop"
          value={businessType}
          onChangeText={setBusinessType}
        />
        <Input
          label="Phone (optional)"
          placeholder="e.g. 9629138079"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
        />
        <Button
          label={submitting ? 'Saving…' : 'Save Business'}
          onPress={handleCreate}
          loading={submitting}
          disabled={!name.trim()}
        />
      </Card>
    </Screen>
  );
}

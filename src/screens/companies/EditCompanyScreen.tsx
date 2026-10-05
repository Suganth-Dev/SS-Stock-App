import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { companyService } from '../../services/companyService';
import { imageService } from '../../services/imageService';
import { useCompanyStore } from '../../store/companyStore';
import { colors, radius, spacing, typography } from '../../theme';
import { MONTH_OPTIONS } from '../../utils/financialYear';
import type { MoreStackParamList } from '../../navigation/MoreStack';
import type { Company } from '../../db/repositories/companyRepository';

type Props = NativeStackScreenProps<MoreStackParamList, 'EditCompany'>;

export function EditCompanyScreen({ route }: Props) {
  const { companyId } = route.params;
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const activeCompanyId = useCompanyStore((s) => s.activeCompanyId);
  const setActiveCompanyId = useCompanyStore((s) => s.setActiveCompanyId);

  const [loading, setLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [canArchive, setCanArchive] = useState(false);

  const [name, setName] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState(4);

  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | undefined>();

  useEffect(() => {
    let cancelled = false;
    Promise.all([companyService.getCompany(companyId), companyService.listCompanies()]).then(([row, allCompanies]) => {
      if (cancelled || !row) return;
      setCompany(row);
      setName(row.name);
      setBusinessType(row.businessType ?? '');
      setPhone(row.phone ?? '');
      setEmail(row.email ?? '');
      setAddress(row.address ?? '');
      setGstNumber(row.gstNumber ?? '');
      setFinancialYearStartMonth(row.financialYearStartMonth);
      setLogoUri(row.logoUri ?? null);
      setCanArchive(allCompanies.length > 1);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  const handleSave = async () => {
    setFormError(undefined);
    setSubmitting(true);
    try {
      await companyService.updateCompany(companyId, {
        name,
        businessType,
        phone,
        email,
        address,
        gstNumber,
        financialYearStartMonth,
      });
      navigation.goBack();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePickLogo = async (source: 'camera' | 'library') => {
    setLogoBusy(true);
    try {
      const uri = source === 'camera' ? await imageService.captureLogoFromCamera() : await imageService.pickLogoFromLibrary();
      if (uri) {
        await companyService.updateLogo(companyId, uri);
        setLogoUri(uri);
      }
    } catch (e) {
      Alert.alert('Could not set logo', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setLogoBusy(false);
    }
  };

  const handleChooseLogo = () => {
    Alert.alert('Business Logo', undefined, [
      { text: 'Take Photo', onPress: () => handlePickLogo('camera') },
      { text: 'Choose from Library', onPress: () => handlePickLogo('library') },
      ...(logoUri
        ? [
            {
              text: 'Remove Logo',
              style: 'destructive' as const,
              onPress: async () => {
                await companyService.updateLogo(companyId, null);
                setLogoUri(null);
              },
            },
          ]
        : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const handleArchive = () => {
    Alert.alert(
      'Archive this business?',
      `"${company?.name}" will be hidden from the business switcher. Its items, sales and reports are kept, not deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          style: 'destructive',
          onPress: async () => {
            try {
              await companyService.archiveCompany(companyId);
              if (activeCompanyId === companyId) {
                const remaining = await companyService.listCompanies();
                setActiveCompanyId(remaining[0]?.id ?? null);
              }
              navigation.goBack();
            } catch (e) {
              Alert.alert('Could not archive', e instanceof Error ? e.message : 'Something went wrong');
            }
          },
        },
      ],
    );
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
      {formError ? <Text style={styles.formError}>{formError}</Text> : null}

      <Card style={styles.card}>
        <Text style={typography.h3}>Business Logo</Text>
        <Text style={styles.hint}>Shown on invoices and report PDFs.</Text>
        <View style={styles.spacer} />
        <View style={styles.logoRow}>
          <Pressable style={styles.logo} onPress={handleChooseLogo} disabled={logoBusy}>
            {logoUri ? (
              <Image source={{ uri: logoUri }} style={styles.logoImage} />
            ) : (
              <Ionicons name="image-outline" size={28} color={colors.textMuted} />
            )}
          </Pressable>
          <Button label={logoUri ? 'Change Logo' : 'Add Logo'} variant="ghost" onPress={handleChooseLogo} loading={logoBusy} />
        </View>
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Business Details</Text>
        <View style={styles.spacer} />
        <Input label="Business name" value={name} onChangeText={setName} />
        <Input label="Business type" placeholder="e.g. Mobile Shop" value={businessType} onChangeText={setBusinessType} />
        <Input label="Phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
        <Input label="Email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
        <Input label="Address" value={address} onChangeText={setAddress} multiline />
        <Input label="GST Number" autoCapitalize="characters" value={gstNumber} onChangeText={setGstNumber} />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Financial Year</Text>
        <Text style={styles.hint}>Used to group Quarterly / Annual reports.</Text>
        <View style={styles.spacer} />
        <Select
          label="Financial year starts in"
          value={financialYearStartMonth}
          options={MONTH_OPTIONS}
          onChange={setFinancialYearStartMonth}
        />
      </Card>

      <Button label={submitting ? 'Saving…' : 'Save Changes'} onPress={handleSave} loading={submitting} disabled={!name.trim()} />

      <Button
        label={canArchive ? 'Archive Business' : 'Add another business to archive this one'}
        variant="danger"
        onPress={handleArchive}
        disabled={!canArchive}
        style={styles.archiveButton}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { ...typography.body, color: colors.textSecondary },
  card: { marginBottom: spacing.lg },
  spacer: { height: spacing.md },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  formError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  archiveButton: { marginTop: spacing.md },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  logo: {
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
  logoImage: { width: '100%', height: '100%' },
});

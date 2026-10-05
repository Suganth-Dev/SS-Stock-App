import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { adminContactConfig } from '../../config/firebaseConfig';
import { formatActivationCodeInput, licenseService } from '../../services/licenseService';
import { driveBackupService } from '../../services/driveBackupService';
import { colors, radius, spacing, typography } from '../../theme';

interface ActivationScreenProps {
  userEmail: string;
  userId: string;
  authToken?: string;
  onActivated: () => void;
  onSignOut: () => void;
}

export function ActivationScreen({
  userEmail,
  userId,
  authToken,
  onActivated,
  onSignOut,
}: ActivationScreenProps) {
  const [code, setCode] = useState('');
  const [activating, setActivating] = useState(false);

  const handleCodeChange = (text: string) => {
    setCode(formatActivationCodeInput(text));
  };

  const handleActivate = async () => {
    const raw = code.replace(/[^A-Z0-9]/gi, '');
    if (raw.length < 12) {
      Alert.alert('Invalid Code', 'Please enter a complete 12-character activation code.');
      return;
    }

    setActivating(true);
    try {
      const result = await licenseService.redeemActivationCode({
        rawCode: code,
        uid: userId,
        email: userEmail,
        authToken,
      });

      if (!result.success) {
        Alert.alert('Activation Failed', result.message || 'The activation code was rejected.');
        return;
      }

      Alert.alert(
        'License Activated!',
        'Your SS-Stock license is active. You can now use all inventory, sales, and billing features offline.',
        [{ text: 'Continue', onPress: onActivated }],
      );
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Failed to verify activation code.');
    } finally {
      setActivating(false);
    }
  };

  const handleContactWhatsApp = async () => {
    const message = `${adminContactConfig.whatsappMessage} ${userEmail}`;
    const cleanNumber = adminContactConfig.whatsappNumber.replace(/[^0-9]/g, '');
    const url = `whatsapp://send?phone=${cleanNumber}&text=${encodeURIComponent(message)}`;

    try {
      const canOpen = await Linking.canOpenURL(url);
      if (canOpen) {
        await Linking.openURL(url);
      } else {
        await Linking.openURL(`https://wa.me/${cleanNumber}?text=${encodeURIComponent(message)}`);
      }
    } catch {
      Alert.alert(
        'Contact Admin',
        `Please message the administrator at ${adminContactConfig.whatsappNumber} with your email (${userEmail}) to request an activation code.`,
      );
    }
  };

  const handleSignOut = async () => {
    await driveBackupService.signOut();
    onSignOut();
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}
      >
        <View style={styles.center}>
          <View style={styles.iconCircle}>
            <Ionicons name="key-outline" size={48} color={colors.primary} />
          </View>

          <Text style={styles.title}>Activation Required</Text>
          <Text style={styles.subtitle}>
            This installation of SS-Stock requires a one-time license activation code.
          </Text>

          <Card style={styles.card}>
            <Text style={styles.label}>Signed in Account</Text>
            <View style={styles.accountRow}>
              <Ionicons name="logo-google" size={18} color={colors.primary} />
              <Text style={styles.accountEmail}>{userEmail}</Text>
            </View>

            <View style={styles.divider} />

            <Text style={styles.label}>Enter Activation Code</Text>
            <TextInput
              style={styles.input}
              placeholder="SS7K-92LP-X4QM"
              placeholderTextColor={colors.textSecondary}
              value={code}
              onChangeText={handleCodeChange}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={14} // 12 chars + 2 hyphens
            />

            <Button
              label="Activate License"
              onPress={handleActivate}
              loading={activating}
              disabled={code.replace(/[^A-Z0-9]/gi, '').length < 12}
              style={styles.activateButton}
            />
          </Card>

          <Button
            label="Get Code on WhatsApp"
            variant="secondary"
            onPress={handleContactWhatsApp}
            style={styles.contactButton}
          />

          <Button
            label="Sign in with different account"
            variant="ghost"
            onPress={handleSignOut}
            style={styles.switchButton}
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: `${colors.primary}15`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: { ...typography.h1, textAlign: 'center' },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
  card: { width: '100%', marginBottom: spacing.md },
  label: { ...typography.caption, color: colors.textSecondary, fontWeight: '700', textTransform: 'uppercase' },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  accountEmail: { ...typography.body, color: colors.textPrimary, fontWeight: '600' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.md },
  input: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
    color: colors.textPrimary,
    backgroundColor: colors.surface,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  activateButton: { marginTop: spacing.xs },
  contactButton: { alignSelf: 'stretch', marginTop: spacing.xs },
  switchButton: { alignSelf: 'stretch', marginTop: spacing.sm },
});

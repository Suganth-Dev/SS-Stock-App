import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { PinPad } from '../../components/PinPad';
import { pinService } from '../../services/pinService';
import { colors, spacing, typography } from '../../theme';

export function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | undefined>();

  const handleChange = async (next: string) => {
    setError(undefined);
    setPin(next);
    if (next.length !== 4) return;
    const valid = await pinService.verifyPin(next);
    if (valid) {
      onUnlock();
    } else {
      setError('Incorrect PIN');
      setPin('');
    }
  };

  const handleForgotPin = () => {
    Alert.alert(
      'Reset App Lock?',
      "This removes the PIN lock from this app. Your business data is not affected — you can set a new PIN anytime from Settings.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset Lock',
          style: 'destructive',
          onPress: async () => {
            await pinService.clearPin();
            onUnlock();
          },
        },
      ],
    );
  };

  return (
    <Screen scroll={false}>
      <View style={styles.wrap}>
        <View style={styles.icon}>
          <Ionicons name="lock-closed" size={28} color={colors.primary} />
        </View>
        <Text style={typography.h2}>Enter PIN</Text>
        <Text style={[styles.hint, error && styles.hintError]}>{error ?? 'Unlock to continue'}</Text>
        <View style={styles.padWrap}>
          <PinPad value={pin} onChange={handleChange} />
        </View>
        <Text style={styles.forgot} onPress={handleForgotPin}>
          Forgot PIN?
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  icon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  hint: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs, marginBottom: spacing.xl },
  hintError: { color: colors.danger },
  padWrap: { marginBottom: spacing.xl },
  forgot: { ...typography.body, color: colors.primary },
});

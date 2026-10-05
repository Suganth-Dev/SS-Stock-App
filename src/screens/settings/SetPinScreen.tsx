import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { Screen } from '../../components/Screen';
import { PinPad } from '../../components/PinPad';
import { pinService } from '../../services/pinService';
import { colors, spacing, typography } from '../../theme';

export function SetPinScreen() {
  const navigation = useNavigation();
  const [stage, setStage] = useState<'enter' | 'confirm'>('enter');
  const [firstPin, setFirstPin] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | undefined>();

  const handleChange = async (next: string) => {
    setError(undefined);
    setPin(next);
    if (next.length !== 4) return;

    if (stage === 'enter') {
      setFirstPin(next);
      setPin('');
      setStage('confirm');
      return;
    }

    if (next === firstPin) {
      await pinService.setPin(next);
      Alert.alert('PIN Set', 'This app is now protected with a PIN.');
      navigation.goBack();
    } else {
      setError('PINs did not match — try again');
      setPin('');
      setFirstPin('');
      setStage('enter');
    }
  };

  return (
    <Screen scroll={false}>
      <View style={styles.wrap}>
        <Text style={typography.h2}>{stage === 'enter' ? 'Set a New PIN' : 'Confirm Your PIN'}</Text>
        <Text style={[styles.hint, error && styles.hintError]}>
          {error ?? (stage === 'enter' ? 'Choose a 4-digit PIN' : 'Enter it again to confirm')}
        </Text>
        <View style={styles.padWrap}>
          <PinPad value={pin} onChange={handleChange} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hint: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs, marginBottom: spacing.xl },
  hintError: { color: colors.danger },
  padWrap: { marginBottom: spacing.xl },
});

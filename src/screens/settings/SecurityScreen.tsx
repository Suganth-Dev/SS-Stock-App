import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { pinService } from '../../services/pinService';
import { securitySettingsService } from '../../services/securitySettingsService';
import { colors, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

export function SecurityScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const [pinEnabled, setPinEnabled] = useState(false);
  const [autoLockEnabled, setAutoLockEnabled] = useState(false);

  useFocusEffect(
    useCallback(() => {
      pinService.isPinSet().then(setPinEnabled);
      securitySettingsService.isAutoLockEnabled().then(setAutoLockEnabled);
    }, []),
  );

  const handleToggleAutoLock = async (value: boolean) => {
    setAutoLockEnabled(value);
    await securitySettingsService.setAutoLockEnabled(value);
  };

  return (
    <Screen scroll={false}>
      <Card style={styles.card}>
        <Pressable
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          onPress={() => navigation.navigate('AppLock')}
        >
          <Ionicons name="lock-closed-outline" size={20} color={colors.primary} />
          <View style={styles.rowText}>
            <Text style={typography.body}>App Lock (PIN)</Text>
            <Text style={styles.hint}>{pinEnabled ? 'Enabled' : 'Disabled'} — require a PIN to open the app</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </Card>

      <Card style={styles.card}>
        <View style={styles.row}>
          <Ionicons name="eye-off-outline" size={20} color={colors.primary} />
          <View style={styles.rowText}>
            <Text style={typography.body}>Auto-Lock on Background</Text>
            <Text style={styles.hint}>
              {pinEnabled
                ? 'Lock again whenever the app is minimized, not just on launch.'
                : 'Enable App Lock (PIN) above first.'}
            </Text>
          </View>
          <Switch
            value={autoLockEnabled}
            onValueChange={handleToggleAutoLock}
            disabled={!pinEnabled}
            trackColor={{ true: colors.primary, false: undefined }}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg, padding: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  rowPressed: { opacity: 0.7 },
  rowText: { flex: 1 },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

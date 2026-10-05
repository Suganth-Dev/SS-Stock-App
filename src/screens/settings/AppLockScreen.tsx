import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { pinService } from '../../services/pinService';
import { colors, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

export function AppLockScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const [enabled, setEnabled] = useState(false);

  useFocusEffect(
    useCallback(() => {
      pinService.isPinSet().then(setEnabled);
    }, []),
  );

  const handleToggle = (value: boolean) => {
    if (value) {
      navigation.navigate('SetPin');
      return;
    }
    Alert.alert('Turn off PIN lock?', 'Anyone who opens this app will be able to see your business data.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Turn Off',
        style: 'destructive',
        onPress: async () => {
          await pinService.clearPin();
          setEnabled(false);
        },
      },
    ]);
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={typography.body}>Enable PIN Lock</Text>
            <Text style={styles.hint}>Require a 4-digit PIN every time the app is opened.</Text>
          </View>
          <Switch value={enabled} onValueChange={handleToggle} trackColor={{ true: colors.primary, false: undefined }} />
        </View>
      </Card>

      {enabled ? <Button label="Change PIN" variant="ghost" onPress={() => navigation.navigate('SetPin')} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowText: { flex: 1 },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});

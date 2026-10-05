import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { colors, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

type Props = NativeStackScreenProps<MoreStackParamList, 'ImportResult'>;

export function ImportResultScreen() {
  const route = useRoute<Props['route']>();
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const { result } = route.params;

  return (
    <Screen>
      <View style={styles.doneWrap}>
        <Text style={typography.h2}>Import Complete</Text>
      </View>

      <Card style={styles.card}>
        <Row label="Created" value={String(result.created)} color={colors.success} />
        <Row label="Skipped" value={String(result.skipped)} color={colors.textSecondary} />
        <Row label="Failed" value={String(result.failed)} color={result.failed > 0 ? colors.danger : colors.textSecondary} />
      </Card>

      {result.failures.length > 0 ? (
        <Card style={styles.card}>
          <Text style={typography.h3}>Failures</Text>
          <View style={styles.spacer} />
          {result.failures.map((failure, index) => (
            <View key={index} style={styles.failureRow}>
              <Text style={typography.body}>{failure.displayName}</Text>
              <Text style={styles.failureText}>{failure.error}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Button label="Done" onPress={() => navigation.popToTop()} style={styles.button} />
    </Screen>
  );
}

function Row({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, { color }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  doneWrap: { alignItems: 'center', marginBottom: spacing.lg },
  card: { marginBottom: spacing.lg },
  spacer: { height: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: { ...typography.body, fontWeight: '700' },
  failureRow: { paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.border },
  failureText: { ...typography.caption, color: colors.danger, marginTop: 2 },
  button: { marginTop: spacing.md },
});

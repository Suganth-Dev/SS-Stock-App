import React from 'react';
import { StyleSheet, Text } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { colors, spacing, typography } from '../../theme';

export function AboutScreen() {
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen>
      <Card style={styles.card}>
        <Ionicons name="cube" size={48} color={colors.primary} style={styles.icon} />
        <Text style={styles.appName}>Stock Manager</Text>
        <Text style={styles.version}>Version {version}</Text>
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>About</Text>
        <Text style={styles.body}>
          Stock Manager is an offline, local-first inventory, billing and accounting app for managing multiple
          businesses from one place. All your data stays on this device — nothing is sent to a server.
        </Text>
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Support</Text>
        <Text style={styles.body}>
          For help or feedback, contact the person who set up this app for you.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg, alignItems: 'center' },
  icon: { marginBottom: spacing.sm },
  appName: { ...typography.h2, color: colors.textPrimary },
  version: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  body: { ...typography.body, color: colors.textSecondary, marginTop: spacing.sm, alignSelf: 'stretch' },
});

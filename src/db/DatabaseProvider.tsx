import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';

import { db } from './client';
import migrations from './migrations/migrations';
import { colors, spacing, typography } from '../theme';
import { backupService } from '../services/backupService';
import { RestoreRecoveryScreen } from '../screens/settings/RestoreRecoveryScreen';

function DatabaseProviderInner({ children }: { children: React.ReactNode }) {
  const { success, error } = useMigrations(db, migrations);
  const [checkedRecovery, setCheckedRecovery] = useState(false);
  const [needsRecovery, setNeedsRecovery] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function checkHealth() {
      // First check for an interrupted restore (e.g. app killed during restore)
      await backupService.handleInterruptedRestoreIfAny();

      if (success) {
        await backupService.confirmRestoreHealthy();
      }

      if (!cancelled) {
        setNeedsRecovery(backupService.hasPendingRestoreSnapshot());
        setCheckedRecovery(true);
      }
    }

    checkHealth();

    return () => {
      cancelled = true;
    };
  }, [success, error]);

  if (!checkedRecovery) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (needsRecovery) {
    return <RestoreRecoveryScreen />;
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Database migration failed</Text>
        <Text style={styles.errorMessage}>{error.message}</Text>
      </View>
    );
  }

  if (!success) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return <>{children}</>;
}

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  return <DatabaseProviderInner>{children}</DatabaseProviderInner>;
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
  },
  errorTitle: {
    ...typography.h3,
    color: colors.danger,
    marginBottom: spacing.sm,
  },
  errorMessage: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

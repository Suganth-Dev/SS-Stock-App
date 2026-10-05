import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { backupService } from '../../services/backupService';
import { colors, spacing, typography } from '../../theme';

/**
 * Rendered directly by DatabaseProvider (outside the navigation tree) when a restore left the
 * database unable to open/migrate cleanly, or failed the post-restore content check. Offers the
 * one safe way out: roll back to the snapshot taken automatically right before that restore ran.
 */
export function RestoreRecoveryScreen() {
  const [restoring, setRestoring] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const handleRestore = async () => {
    setError(undefined);
    setRestoring(true);
    try {
      await backupService.rollbackToPreRestoreSnapshot();
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setRestoring(false);
    }
  };

  if (done) {
    return (
      <Screen>
        <View style={styles.wrap}>
          <Text style={typography.h2}>Previous Data Restored</Text>
          <Text style={[styles.hint, styles.center]}>
            Now swipe this app away from your phone's Recent Apps list (just pressing Home is not enough) and open it
            again from the home screen — your data from before the last restore attempt is back.
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.wrap}>
        <Text style={typography.h2}>Restore Didn't Complete Safely</Text>
        <Text style={[styles.hint, styles.center]}>
          The last restore attempt didn't finish cleanly. Nothing further has been changed — you can safely go back to
          exactly what was on this device before that restore started.
        </Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label={restoring ? 'Restoring…' : 'Restore Previous Data'} onPress={handleRestore} loading={restoring} style={styles.button} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', marginTop: spacing.xxl, gap: spacing.md, paddingHorizontal: spacing.lg },
  hint: { ...typography.body, color: colors.textSecondary },
  center: { textAlign: 'center' },
  button: { marginTop: spacing.md, alignSelf: 'stretch' },
  error: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerLight,
    borderRadius: 10,
    padding: spacing.sm,
    alignSelf: 'stretch',
    textAlign: 'center',
  },
});

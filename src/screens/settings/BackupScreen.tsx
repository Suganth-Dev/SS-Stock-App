import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Screen } from '../../components/Screen';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { backupService } from '../../services/backupService';
import { colors, spacing, typography } from '../../theme';
import type { MoreStackParamList } from '../../navigation/MoreStack';

export function BackupScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStackParamList>>();
  const [sharing, setSharing] = useState(false);
  const [pickingFile, setPickingFile] = useState(false);

  const handleShareBackup = async () => {
    setSharing(true);
    try {
      await backupService.shareBackup();
    } catch (e) {
      Alert.alert('Backup failed', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSharing(false);
    }
  };

  const handleChooseFile = async () => {
    setPickingFile(true);
    try {
      const uri = await backupService.pickBackupFile();
      if (!uri) return;
      const manifest = await backupService.readManifest(uri);
      navigation.navigate('RestoreConfirm', { zipUri: uri, manifest });
    } catch (e) {
      Alert.alert('Could not read backup', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setPickingFile(false);
    }
  };

  return (
    <Screen>
      <Card style={styles.card}>
        <Text style={typography.h3}>Create Backup</Text>
        <View style={styles.spacer} />
        <Text style={styles.hint}>
          Save every business, item, party, sale, purchase and item photo on this device into a single backup file
          you can store safely — a new phone, a wipe, or an accidental delete won't lose your data.
        </Text>
        <Button label="Share Backup" onPress={handleShareBackup} loading={sharing} style={styles.button} />
      </Card>

      <Card style={styles.card}>
        <Text style={typography.h3}>Restore from Backup</Text>
        <View style={styles.spacer} />
        <Text style={styles.hint}>
          Restoring replaces everything currently on this device with the contents of the backup file. You'll see
          exactly what's inside before anything is changed.
        </Text>
        <Button label="Choose Backup File" variant="secondary" onPress={handleChooseFile} loading={pickingFile} style={styles.button} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg },
  spacer: { height: spacing.sm },
  hint: { ...typography.body, color: colors.textSecondary },
  button: { marginTop: spacing.md },
});

import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/Screen';
import { Button } from '../../components/Button';
import { backupService } from '../../services/backupService';
import { driveBackupService } from '../../services/driveBackupService';
import { licenseService, getOrCreateDeviceId } from '../../services/licenseService';
import { colors, spacing, typography } from '../../theme';

export function WelcomeScreen() {
  const navigation = useNavigation<any>();
  const [pickingFile, setPickingFile] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const handleGetStarted = async () => {
    const cached = await licenseService.loadCachedLicense();
    if (!cached || cached.status !== 'ACTIVE') {
      Alert.alert(
        'Activation Required',
        'Please sign in with Google to activate your license before setting up your business.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign in with Google', onPress: handleContinueWithGoogle },
        ],
      );
      return;
    }
    navigation.navigate('AddCompany');
  };

  const handleRestoreFromBackup = async () => {
    setPickingFile(true);
    try {
      const uri = await backupService.pickBackupFile();
      if (!uri) return;
      const manifest = await backupService.readManifest(uri);
      navigation.navigate('RestoreConfirm', { zipUri: uri, manifest, origin: 'onboarding' });
    } catch (e) {
      Alert.alert('Could not read backup', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setPickingFile(false);
    }
  };

  const handleContinueWithGoogle = async () => {
    setSigningIn(true);
    try {
      const { email, id } = await driveBackupService.signIn();
      const deviceId = await getOrCreateDeviceId();
      const userKey = id || email;
      const license = await licenseService.checkRemoteLicense(userKey, undefined, email);

      if (license.status === 'BLOCKED') {
        Alert.alert('Account Suspended', 'Your account has been suspended by the administrator.');
        await driveBackupService.signOut();
        return;
      }

      // Save cached offline license
      await licenseService.saveCachedLicense({
        uid: userKey,
        email,
        deviceId,
        status: 'ACTIVE',
        activatedAt: Date.now(),
        lastVerifiedAt: Date.now(),
      });

      const existing = await driveBackupService.findExistingBackupFile();
      if (!existing) {
        Alert.alert(
          'Google Account Connected',
          `Signed in as ${email}.\n\nNo previous SS-Stock backup was found in this account's Google Drive. Would you like to create your first business now?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Start Fresh',
              onPress: () => navigation.navigate('AddCompany'),
            },
          ],
        );
        return;
      }
      const zipUri = await driveBackupService.downloadBackupToLocalFile(existing.id);
      const manifest = await backupService.readManifest(zipUri);
      navigation.navigate('RestoreConfirm', { zipUri, manifest, origin: 'onboarding' });
    } catch (e) {
      Alert.alert('Google Sign-In failed', e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <Screen>
      <View style={styles.center}>
        <Ionicons name="storefront-outline" size={72} color={colors.primary} />
        <Text style={styles.title}>Welcome to Stock Manager</Text>
        <Text style={styles.subtitle}>
          Let's set up your business. It only takes a minute, and everything stays on this device.
        </Text>
        <Button label="Get Started" onPress={handleGetStarted} style={styles.button} />
        <Button
          label="Restore from Backup"
          variant="secondary"
          onPress={handleRestoreFromBackup}
          loading={pickingFile}
          style={styles.button}
        />
        <Button
          label="Continue with Google"
          variant="secondary"
          onPress={handleContinueWithGoogle}
          loading={signingIn}
          style={styles.button}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: spacing.xxl },
  title: { ...typography.h1, textAlign: 'center', marginTop: spacing.lg },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  button: { marginTop: spacing.md, alignSelf: 'stretch', marginHorizontal: spacing.lg },
});

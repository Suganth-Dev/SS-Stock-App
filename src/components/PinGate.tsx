import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';

import { pinService } from '../services/pinService';
import { securitySettingsService } from '../services/securitySettingsService';
import { LockScreen } from '../screens/lock/LockScreen';
import { colors } from '../theme';

export function PinGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<'checking' | 'locked' | 'unlocked'>('checking');
  const appState = useRef(AppState.currentState);
  const statusRef = useRef(status);
  statusRef.current = status;

  useEffect(() => {
    pinService.isPinSet().then((isSet) => setStatus(isSet ? 'locked' : 'unlocked'));
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextState) => {
      const wasActive = appState.current === 'active';
      appState.current = nextState;
      if (wasActive && nextState.match(/inactive|background/) && statusRef.current === 'unlocked') {
        const [pinSet, autoLockEnabled] = await Promise.all([
          pinService.isPinSet(),
          securitySettingsService.isAutoLockEnabled(),
        ]);
        if (pinSet && autoLockEnabled) {
          setStatus('locked');
        }
      }
    });
    return () => subscription.remove();
  }, []);

  if (status === 'checking') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (status === 'locked') {
    return <LockScreen onUnlock={() => setStatus('unlocked')} />;
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});

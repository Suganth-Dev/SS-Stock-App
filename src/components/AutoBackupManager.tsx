import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { driveBackupService } from '../services/driveBackupService';

const FOREGROUND_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * Mounted as a sibling of <PinGate> in App.tsx, not inside it — PinGate replaces its children
 * with <LockScreen> whenever it locks, which would unmount this and its AppState listener along
 * with it if nested inside. This is a second, independent AppState subscription; React Native
 * supports arbitrarily many concurrent listeners with no conflict between them.
 *
 * Renders nothing — its only job is running driveBackupService.maybeAutoBackup() on app launch,
 * on an hourly foreground timer, and on the active→background transition. Every one of those
 * calls is itself a safe no-op when the user never signed in to Google Drive.
 */
export function AutoBackupManager() {
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    driveBackupService.restoreSessionOnLaunch().finally(() => {
      driveBackupService.maybeAutoBackup();
    });

    const intervalId = setInterval(() => {
      driveBackupService.maybeAutoBackup();
    }, FOREGROUND_CHECK_INTERVAL_MS);

    const subscription = AppState.addEventListener('change', (nextState) => {
      const wasActive = appState.current === 'active';
      appState.current = nextState;
      if (wasActive && nextState.match(/inactive|background/)) {
        driveBackupService.maybeAutoBackup();
      }
    });

    return () => {
      clearInterval(intervalId);
      subscription.remove();
    };
  }, []);

  return null;
}

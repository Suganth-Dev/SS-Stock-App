import * as SecureStore from 'expo-secure-store';

const AUTO_LOCK_KEY = 'auto_lock_on_background';

export const securitySettingsService = {
  async isAutoLockEnabled(): Promise<boolean> {
    return (await SecureStore.getItemAsync(AUTO_LOCK_KEY)) === 'true';
  },

  async setAutoLockEnabled(enabled: boolean): Promise<void> {
    await SecureStore.setItemAsync(AUTO_LOCK_KEY, enabled ? 'true' : 'false');
  },
};

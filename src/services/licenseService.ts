import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as Application from 'expo-application';
import { Platform } from 'react-native';

import { firebaseRtdb } from './firebaseClient';
import { isFirebaseConfigured } from '../config/firebaseConfig';
import type {
  ActivationCodeRecord,
  CachedLicenseState,
  CachedDeviceState,
  DeviceRecord,
  UserLicenseStatus,
  UserRecord,
} from '../types/license';

const CACHED_LICENSE_KEY = 'ss_stock_cached_license';
const CACHED_DEVICE_KEY = 'ss_stock_cached_device';
const DEVICE_ID_KEY = 'ss_stock_device_id';

/**
 * Normalizes and hashes an activation code with SHA-256.
 * Example: "ss7k-92lp-x4qm" -> "SS7K92LPX4QM" -> sha256 hex string.
 */
export async function hashActivationCode(rawCode: string): Promise<string> {
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  try {
    const res = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, normalized);
    if (res && res.length > 0) return res;
  } catch {}
  try {
    // Node / Jest environment fallback
    const nodeCrypto = require('crypto');
    return nodeCrypto.createHash('sha256').update(normalized).digest('hex');
  } catch {
    return normalized;
  }
}

/**
 * Formats a clean 12-character activation code with hyphens (e.g. SS7K-92LP-X4QM).
 */
export function formatActivationCodeInput(text: string): string {
  const cleaned = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const parts: string[] = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    parts.push(cleaned.slice(i, i + 4));
  }
  return parts.join('-');
}

/**
 * Sanitizes keys for Firebase Realtime Database (removes illegal characters: . # $ [ ] /)
 */
export function sanitizeFirebaseKey(key: string): string {
  return key.replace(/[.#$[\]/]/g, '_');
}

/**
 * Returns human-readable device model name (e.g. "Samsung SM-G991B").
 */
export function getDeviceModelName(): string {
  if (Platform.OS === 'android') {
    const constants = Platform.constants as any;
    const brand = constants?.Brand || constants?.Manufacturer || '';
    const model = constants?.Model || '';
    const name = `${brand} ${model}`.trim();
    return name.length > 0 ? name : 'Android Phone';
  }
  return 'Mobile Device';
}

/**
 * Gets or creates a persistent hardware installation device ID.
 * Uses Android's hardware ANDROID_ID which persists across uninstallation and reinstallation.
 */
export async function getOrCreateDeviceId(): Promise<string> {
  try {
    if (Platform.OS === 'android') {
      const androidId = Application.getAndroidId();
      if (androidId && androidId.length > 0) {
        return `DEV_${androidId.toUpperCase()}`;
      }
    }
  } catch {}

  try {
    const existing = await SecureStore.getItemAsync(DEVICE_ID_KEY);
    if (existing) return existing;
    const newId = `DEV_${Crypto.randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`;
    await SecureStore.setItemAsync(DEVICE_ID_KEY, newId);
    return newId;
  } catch {
    return 'DEV_DEFAULT_PHONE';
  }
}

export const licenseService = {
  /**
   * Loads the cached device activation status from SecureStore.
   */
  async loadCachedDevice(): Promise<CachedDeviceState | null> {
    try {
      const raw = await SecureStore.getItemAsync(CACHED_DEVICE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CachedDeviceState;
      const currentDeviceId = await getOrCreateDeviceId();
      if (parsed.deviceId && parsed.deviceId !== currentDeviceId) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },

  /**
   * Saves the cached device activation status to SecureStore.
   */
  async saveCachedDevice(state: CachedDeviceState): Promise<void> {
    await SecureStore.setItemAsync(CACHED_DEVICE_KEY, JSON.stringify(state));
  },

  /**
   * Checks whether this phone is activated or registers a new pending request.
   * If the app was uninstalled and reinstalled on the same phone, this recognizes
   * the existing active record in Firebase and returns 'ACTIVE' immediately.
   */
  async checkOrRegisterDevice(): Promise<{
    status: 'ACTIVE' | 'PENDING' | 'DEACTIVATED';
    deviceId: string;
    model: string;
  }> {
    const deviceId = await getOrCreateDeviceId();
    const model = getDeviceModelName();

    // 1. Check offline local cache first for instant opening
    const cached = await this.loadCachedDevice();
    if (cached && cached.status === 'ACTIVE') {
      return { status: 'ACTIVE', deviceId, model };
    }

    // 2. If Firebase is not configured, allow local testing
    if (!isFirebaseConfigured()) {
      return { status: cached?.status || 'PENDING', deviceId, model };
    }

    try {
      // 3. Query Firebase Realtime Database
      const remoteDevice = await firebaseRtdb.get<DeviceRecord>(`devices/${deviceId}`);

      if (remoteDevice) {
        const status = remoteDevice.status || 'PENDING';
        if (status === 'ACTIVE') {
          // Reinstall recovery: device is already verified in Firebase!
          await this.saveCachedDevice({
            deviceId,
            model,
            status: 'ACTIVE',
            activatedAt: remoteDevice.activatedAt,
          });
        }
        return { status, deviceId, model };
      }

      // 4. Device does not exist in Firebase yet: register as PENDING request
      const newPendingDevice: DeviceRecord = {
        deviceId,
        model,
        status: 'PENDING',
        requestedAt: Date.now(),
      };
      await firebaseRtdb.put<DeviceRecord>(`devices/${deviceId}`, newPendingDevice);
      return { status: 'PENDING', deviceId, model };
    } catch (e) {
      console.warn('[LicenseService] Failed to check device status online:', e);
      // Fallback to offline cache if device has previously been active
      if (cached) {
        return { status: cached.status, deviceId, model };
      }
      return { status: 'PENDING', deviceId, model };
    }
  },

  /**
   * Verifies an activation code entered on the Device Verification Screen.
   * Ensures the code is locked to THIS device if targetDeviceId was specified.
   */
  async redeemDeviceCode(rawCode: string): Promise<{ success: boolean; message?: string }> {
    const deviceId = await getOrCreateDeviceId();
    const model = getDeviceModelName();
    const codeHash = await hashActivationCode(rawCode);

    if (!isFirebaseConfigured()) {
      // Mock / offline fallback
      await this.saveCachedDevice({
        deviceId,
        model,
        status: 'ACTIVE',
        activatedAt: Date.now(),
      });
      return { success: true };
    }

    try {
      // 1. Fetch activation code record from Firebase
      const codeRecord = await firebaseRtdb.get<ActivationCodeRecord>(`activationCodes/${codeHash}`);
      if (!codeRecord) {
        return { success: false, message: 'Invalid activation code. Please check and try again.' };
      }

      // 2. If code was locked to a specific device, verify device match!
      if (codeRecord.targetDeviceId && codeRecord.targetDeviceId !== deviceId) {
        return {
          success: false,
          message: `This activation code is locked to a different device (${codeRecord.targetDeviceId}). It cannot be used on this phone.`,
        };
      }

      // 3. Check if code was already used on another device
      if (codeRecord.status === 'USED' && codeRecord.usedDeviceId !== deviceId) {
        return {
          success: false,
          message: 'This activation code has already been redeemed on another phone.',
        };
      }

      const now = Date.now();

      // 4. Mark code as USED
      await firebaseRtdb.patch<Partial<ActivationCodeRecord>>(`activationCodes/${codeHash}`, {
        status: 'USED',
        usedAt: now,
        usedDeviceId: deviceId,
      });

      // 5. Update device status to ACTIVE in Firebase
      await firebaseRtdb.patch<Partial<DeviceRecord>>(`devices/${deviceId}`, {
        status: 'ACTIVE',
        activatedAt: now,
      });

      // 6. Cache active status in SecureStore
      await this.saveCachedDevice({
        deviceId,
        model,
        status: 'ACTIVE',
        activatedAt: now,
      });

      return { success: true };
    } catch (e: any) {
      console.error('[LicenseService] Device redemption error:', e);
      return { success: false, message: e.message || 'Verification failed. Please try again.' };
    }
  },

  /**
   * Loads the cached offline license state from SecureStore.
   */
  async loadCachedLicense(): Promise<CachedLicenseState | null> {
    try {
      const raw = await SecureStore.getItemAsync(CACHED_LICENSE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CachedLicenseState;
      const currentDeviceId = await getOrCreateDeviceId();
      if (parsed.deviceId && parsed.deviceId !== currentDeviceId) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },

  /**
   * Saves the active license to SecureStore for offline verification.
   */
  async saveCachedLicense(state: CachedLicenseState): Promise<void> {
    await SecureStore.setItemAsync(CACHED_LICENSE_KEY, JSON.stringify(state));
  },

  /**
   * Clears cached license on logout or deactivation.
   */
  async clearCachedLicense(): Promise<void> {
    await SecureStore.deleteItemAsync(CACHED_LICENSE_KEY).catch(() => {});
    await SecureStore.deleteItemAsync(CACHED_DEVICE_KEY).catch(() => {});
  },

  /**
   * Checks the user's license status from Firebase Realtime Database.
   */
  async checkRemoteLicense(uid: string, authToken?: string, email?: string): Promise<{
    status: UserLicenseStatus;
    deviceId?: string;
    email?: string;
  }> {
    const safeKey = sanitizeFirebaseKey(uid);
    if (!isFirebaseConfigured()) {
      const cached = await this.loadCachedLicense();
      if (cached) return { status: cached.status, deviceId: cached.deviceId, email: cached.email };
      return { status: 'ACTIVE' };
    }

    try {
      const user = await firebaseRtdb.get<UserRecord>(`users/${safeKey}`, authToken);
      const deviceId = await getOrCreateDeviceId();
      if (!user) {
        // Automatically register Google user in Realtime Database under this verified device
        const newRecord: UserRecord = {
          uid: safeKey,
          email: email || (uid.includes('@') ? uid : ''),
          status: 'ACTIVE',
          deviceId,
          activatedAt: Date.now(),
          lastLoginAt: Date.now(),
        };
        await firebaseRtdb.put<UserRecord>(`users/${safeKey}`, newRecord, authToken);
        return { status: 'ACTIVE', deviceId, email: newRecord.email };
      }

      // Update lastLoginAt
      await firebaseRtdb.patch<Partial<UserRecord>>(`users/${safeKey}`, {
        lastLoginAt: Date.now(),
        deviceId,
      }, authToken);

      return {
        status: user.status || 'ACTIVE',
        deviceId: user.deviceId || deviceId,
        email: user.email || email,
      };
    } catch (e) {
      console.warn('[LicenseService] Failed to check remote license:', e);
      return { status: 'ACTIVE', email: email || uid };
    }
  },

  /**
   * Redeems an activation code, binds the device, and marks the user as ACTIVE.
   */
  async redeemActivationCode(params: {
    rawCode: string;
    uid: string;
    email: string;
    authToken?: string;
  }): Promise<{ success: boolean; message?: string }> {
    const { rawCode, uid, email, authToken } = params;
    const deviceId = await getOrCreateDeviceId();
    const codeHash = await hashActivationCode(rawCode);

    if (!isFirebaseConfigured()) {
      const state: CachedLicenseState = {
        uid,
        email,
        deviceId,
        status: 'ACTIVE',
        activatedAt: Date.now(),
        lastVerifiedAt: Date.now(),
      };
      await this.saveCachedLicense(state);
      return { success: true };
    }

    const codeRecord = await firebaseRtdb.get<ActivationCodeRecord>(`activationCodes/${codeHash}`, authToken);
    if (!codeRecord) {
      return { success: false, message: 'Invalid activation code. Please check and try again.' };
    }

    if (codeRecord.targetDeviceId && codeRecord.targetDeviceId !== deviceId) {
      return {
        success: false,
        message: `This activation code is locked to device ${codeRecord.targetDeviceId}. It cannot be used on this phone.`,
      };
    }

    if (codeRecord.status === 'USED') {
      if (codeRecord.usedByUid === uid) {
        const state: CachedLicenseState = {
          uid,
          email,
          deviceId,
          status: 'ACTIVE',
          activatedAt: codeRecord.usedAt || Date.now(),
          lastVerifiedAt: Date.now(),
        };
        await this.saveCachedLicense(state);
        return { success: true };
      }
      return { success: false, message: 'This activation code has already been used on another account.' };
    }

    const now = Date.now();

    await firebaseRtdb.patch<Partial<ActivationCodeRecord>>(
      `activationCodes/${codeHash}`,
      {
        status: 'USED',
        usedAt: now,
        usedByUid: uid,
        usedByEmail: email,
        usedDeviceId: deviceId,
      },
      authToken,
    );

    const userUpdate: Partial<UserRecord> = {
      uid,
      email,
      status: 'ACTIVE',
      deviceId,
      activatedAt: now,
      lastLoginAt: now,
    };
    const safeUid = sanitizeFirebaseKey(uid);
    await firebaseRtdb.patch<Partial<UserRecord>>(`users/${safeUid}`, userUpdate, authToken);

    const deviceUpdate: DeviceRecord = {
      deviceId,
      uid,
      status: 'ACTIVE',
      activatedAt: now,
      lastSeenAt: now,
    };
    await firebaseRtdb.put<DeviceRecord>(`devices/${deviceId}`, deviceUpdate, authToken);

    const state: CachedLicenseState = {
      uid,
      email,
      deviceId,
      status: 'ACTIVE',
      activatedAt: now,
      lastVerifiedAt: now,
    };
    await this.saveCachedLicense(state);

    return { success: true };
  },
};

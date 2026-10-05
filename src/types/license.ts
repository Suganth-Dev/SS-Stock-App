export type UserLicenseStatus = 'ACTIVE' | 'PENDING' | 'BLOCKED';

export interface UserRecord {
  uid: string;
  email: string;
  status: UserLicenseStatus;
  licenseId?: string;
  deviceId?: string;
  activatedAt?: number;
  lastLoginAt?: number;
}

export interface ActivationCodeRecord {
  codeHash: string;
  codeDisplay?: string;
  targetDeviceId?: string; // If set, only this specific hardware device can redeem it
  deviceModel?: string;
  status: 'UNUSED' | 'USED';
  createdAt: number;
  usedAt?: number | null;
  usedByUid?: string | null;
  usedByEmail?: string | null;
  usedDeviceId?: string | null;
}

export interface DeviceRecord {
  deviceId: string;
  uid?: string;
  model?: string;
  status: 'ACTIVE' | 'PENDING' | 'DEACTIVATED';
  requestedAt?: number;
  activatedAt?: number;
  lastSeenAt?: number;
}

export interface CachedLicenseState {
  uid: string;
  email: string;
  deviceId: string;
  status: UserLicenseStatus;
  activatedAt: number;
  lastVerifiedAt: number;
}

export interface CachedDeviceState {
  deviceId: string;
  model: string;
  status: 'ACTIVE' | 'PENDING' | 'DEACTIVATED';
  activatedAt?: number;
}


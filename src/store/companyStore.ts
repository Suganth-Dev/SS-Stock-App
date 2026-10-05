import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

interface CompanyState {
  activeCompanyId: number | null;
  setActiveCompanyId: (id: number | null) => void;
}

export const ACTIVE_COMPANY_KEY = 'active_company_id';

export const useCompanyStore = create<CompanyState>((set) => ({
  activeCompanyId: null,
  setActiveCompanyId: (id) => {
    set({ activeCompanyId: id });
    if (id == null) {
      SecureStore.deleteItemAsync(ACTIVE_COMPANY_KEY).catch(() => {});
    } else {
      SecureStore.setItemAsync(ACTIVE_COMPANY_KEY, String(id)).catch(() => {});
    }
  },
}));

/**
 * Reads back whichever business was active when the app was last closed, so a cold start can
 * resume there instead of always defaulting to the first-ever-created business. Returns null if
 * nothing was ever persisted (fresh install) or the value is unreadable.
 */
export async function loadPersistedActiveCompanyId(): Promise<number | null> {
  try {
    const raw = await SecureStore.getItemAsync(ACTIVE_COMPANY_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Used by backupService right after a restore, to seed the persisted active-company key from
 * the backup's manifest — so the app reopens in the same business that was active when the
 * backup was made, rather than always falling back to the oldest one. RootNavigator's existing
 * bootstrap logic already validates this id still exists and isn't archived before trusting it.
 */
export async function persistActiveCompanyId(id: number): Promise<void> {
  await SecureStore.setItemAsync(ACTIVE_COMPANY_KEY, String(id));
}

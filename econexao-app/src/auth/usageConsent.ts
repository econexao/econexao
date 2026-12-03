import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const USAGE_CONSENT_VERSION = 1;
const STORAGE_KEY = 'econexao_usage_consent';
const ACCEPTED_VALUE = String(USAGE_CONSENT_VERSION);
const pendingEvents = new Set<AbortController>();
let revokedInProcess = false;
let consentRevision = 0;
let pendingWrite = Promise.resolve(true);

export function usagePlatform(): 'web' | 'android' | null {
  return Platform.OS === 'web' || Platform.OS === 'android' ? Platform.OS : null;
}

function hasWebUsageConsent(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === ACCEPTED_VALUE;
  } catch {
    return false;
  }
}

export async function hasUsageConsent(): Promise<boolean> {
  if (revokedInProcess || !usagePlatform()) return false;
  if (Platform.OS === 'web') return hasWebUsageConsent();
  try {
    const value = await SecureStore.getItemAsync(STORAGE_KEY);
    return !revokedInProcess && value === ACCEPTED_VALUE;
  } catch {
    return false;
  }
}

export function setUsageConsent(allow: boolean): Promise<boolean> {
  if (!usagePlatform()) return Promise.resolve(false);
  const revision = ++consentRevision;
  if (!allow) {
    revokedInProcess = true;
    pendingEvents.forEach((event) => event.abort());
  }
  pendingWrite = pendingWrite.then(async () => {
    try {
      if (Platform.OS === 'web') {
        if (allow) window.localStorage.setItem(STORAGE_KEY, ACCEPTED_VALUE);
        else window.localStorage.removeItem(STORAGE_KEY);
      } else if (allow) {
        await SecureStore.setItemAsync(STORAGE_KEY, ACCEPTED_VALUE, {
          keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        });
      } else {
        await SecureStore.deleteItemAsync(STORAGE_KEY);
      }
      if (consentRevision === revision) revokedInProcess = false;
      return true;
    } catch {
      return false;
    }
  });
  return pendingWrite;
}

export function subscribeToUsageConsentStorageChange(listener: () => void): () => void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

export async function withUsageConsent(
  send: (signal: AbortSignal, canSend: () => boolean) => Promise<void>,
): Promise<void> {
  if (!usagePlatform()) return;
  const controller = new AbortController();
  pendingEvents.add(controller);
  const unsubscribe = subscribeToUsageConsentStorageChange(() => controller.abort());
  const timeout = setTimeout(() => controller.abort(), 5000);
  const canSend = () => !controller.signal.aborted
    && !revokedInProcess
    && (Platform.OS !== 'web' || hasWebUsageConsent());
  try {
    if (await hasUsageConsent() && canSend()) {
      await send(controller.signal, canSend);
    }
  } finally {
    clearTimeout(timeout);
    unsubscribe();
    pendingEvents.delete(controller);
  }
}

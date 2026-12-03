import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { hasUsageConsent, setUsageConsent } from '../auth/usageConsent';
import { apiClient } from './client';
import { recordUsageEvent } from './usageTelemetry';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'unlocked',
}));

const originalPlatform = Object.getOwnPropertyDescriptor(Platform, 'OS');
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
const fetchMock = jest.fn();
const originalFetch = globalThis.fetch;
const refresh = jest.fn();
const ROUTE_ID = 'ec0e0000-0000-4000-8000-000000000001';

async function settleTelemetry() {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

function prepareStorage(platform: 'web' | 'android', initialValue: string | null = null) {
  let value = initialValue;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: platform });
  jest.mocked(SecureStore.getItemAsync).mockImplementation(async () => value);
  jest.mocked(SecureStore.setItemAsync).mockImplementation(async (_, nextValue) => { value = nextValue; });
  jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async () => { value = null; });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: () => value,
        setItem: (_: string, nextValue: string) => { value = nextValue; },
        removeItem: () => { value = null; },
      },
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    },
  });
  return (storedValue: string | null) => { value = storedValue; };
}

describe('consented usage event delivery', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    globalThis.fetch = fetchMock;
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    apiClient.configureAuth(() => 'existing-guest-token', refresh);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalPlatform) Object.defineProperty(Platform, 'OS', originalPlatform);
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  });

  it.each(['web', 'android'] as const)('sends only after opt-in and stops on revoke in %s', async (platform) => {
    prepareStorage(platform);
    recordUsageEvent({ event_type: 'contact_phone_clicked' });
    await settleTelemetry();
    expect(fetchMock).not.toHaveBeenCalled();

    await expect(setUsageConsent(true)).resolves.toBe(true);
    recordUsageEvent({ event_type: 'route_map_loaded', route_id: ROUTE_ID });
    await settleTelemetry();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:8000/api/v1/telemetry/events');
    expect(request.headers.Authorization).toBe('Bearer existing-guest-token');
    expect(JSON.parse(request.body)).toEqual({
      event_type: 'route_map_loaded',
      route_id: ROUTE_ID,
      consent_version: 1,
      platform,
    });

    const revocation = setUsageConsent(false);
    recordUsageEvent({ event_type: 'contact_phone_clicked' });
    await revocation;
    await settleTelemetry();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects an outdated consent and skips delivery if the existing session is missing', async () => {
    prepareStorage('android', '0');
    await expect(hasUsageConsent()).resolves.toBe(false);
    recordUsageEvent({ event_type: 'contact_map_clicked' });
    await settleTelemetry();
    expect(fetchMock).not.toHaveBeenCalled();

    await setUsageConsent(true);
    apiClient.configureAuth(() => null, refresh);
    recordUsageEvent({ event_type: 'contact_map_clicked' });
    await settleTelemetry();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it('does not refresh or replay a rejected event and omits actor data', async () => {
    prepareStorage('web');
    await setUsageConsent(true);
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    recordUsageEvent({ event_type: 'contact_website_clicked' });
    await settleTelemetry();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      event_type: 'contact_website_clicked',
      consent_version: 1,
      platform: 'web',
    });
    expect(refresh).not.toHaveBeenCalled();
  });

  it('aborts a pending request as soon as revocation starts', async () => {
    prepareStorage('android');
    await setUsageConsent(true);
    let requestSignal: AbortSignal | undefined;
    fetchMock.mockImplementation((_, request: RequestInit) => new Promise((_, reject) => {
      requestSignal = request.signal ?? undefined;
      requestSignal?.addEventListener('abort', () => reject(new Error('aborted')));
    }));
    recordUsageEvent({ event_type: 'contact_map_clicked' });
    await settleTelemetry();
    expect(requestSignal?.aborted).toBe(false);
    const revocation = setUsageConsent(false);
    expect(requestSignal?.aborted).toBe(true);
    await revocation;
    await settleTelemetry();
  });

  it('rechecks Web storage if consent is removed while waiting for the token', async () => {
    const setStoredValue = prepareStorage('web', '1');
    let provideToken!: (token: string) => void;
    const getToken = jest.fn(() => new Promise<string>((resolve) => { provideToken = resolve; }));
    apiClient.configureAuth(getToken, refresh);
    recordUsageEvent({ event_type: 'contact_map_clicked' });
    await settleTelemetry();
    expect(getToken).toHaveBeenCalledTimes(1);
    setStoredValue(null);
    provideToken('existing-guest-token');
    await settleTelemetry();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

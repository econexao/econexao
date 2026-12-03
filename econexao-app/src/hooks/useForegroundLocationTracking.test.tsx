import React from 'react';
import { AppState, Platform } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import * as Location from 'expo-location';
import { useForegroundLocationTracking } from './useForegroundLocationTracking';

jest.mock('expo-location', () => ({ Accuracy: { Balanced: 3 }, watchPositionAsync: jest.fn() }));

const position = (latitude: number) => ({ coords: { latitude, longitude: -54.9, accuracy: 10 } });

describe('foreground location tracking', () => {
  let onPosition: jest.Mock;
  let remove: jest.Mock;
  let onChange: (position: any) => void;
  let appChange: () => void;

  function Consumer({ enabled, onError, onInterrupted }: { enabled: boolean; onError?: () => void; onInterrupted?: () => void }) {
    useForegroundLocationTracking({ enabled, onPosition, onError, onInterrupted });
    return null;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(1000000);
    onPosition = jest.fn();
    remove = jest.fn();
    Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, callback) => {
      appChange = callback as () => void;
      return { remove: jest.fn() };
    });
    (Location.watchPositionAsync as jest.Mock).mockImplementation(async (_options, callback) => {
      onChange = callback;
      return { remove };
    });
  });

  afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

  it('does not observe location until enabled, and throttles updates by time and distance', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => { tree = renderer.create(<Consumer enabled={false} />); });
    expect(Location.watchPositionAsync).not.toHaveBeenCalled();
    await act(async () => { tree.update(<Consumer enabled />); });
    act(() => onChange(position(-2.6)));
    act(() => { jest.advanceTimersByTime(30000); onChange(position(-2.6001)); });
    expect(onPosition).toHaveBeenCalledTimes(1);
    act(() => onChange(position(-2.602)));
    expect(onPosition).toHaveBeenCalledTimes(2);
    await act(async () => { tree.update(<Consumer enabled={false} />); });
    expect(remove).toHaveBeenCalledTimes(1);
    act(() => onChange(position(-2.61)));
    expect(onPosition).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });

  it('stops in the background and waits for a new explicit activation', async () => {
    let tree!: renderer.ReactTestRenderer;
    const onInterrupted = jest.fn();
    await act(async () => { tree = renderer.create(<Consumer enabled onInterrupted={onInterrupted} />); });
    Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'background' });
    act(() => appChange());
    expect(remove).toHaveBeenCalledTimes(1);
    expect(onInterrupted).toHaveBeenCalledTimes(1);
    Object.defineProperty(AppState, 'currentState', { configurable: true, value: 'active' });
    await act(async () => appChange());
    expect(Location.watchPositionAsync).toHaveBeenCalledTimes(1);
    await act(async () => { tree.update(<Consumer enabled={false} onInterrupted={onInterrupted} />); });
    await act(async () => { tree.update(<Consumer enabled onInterrupted={onInterrupted} />); });
    expect(Location.watchPositionAsync).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });

  it('removes a subscription that resolves after unmount', async () => {
    let resolveWatch!: (value: { remove: jest.Mock }) => void;
    (Location.watchPositionAsync as jest.Mock).mockImplementationOnce(() => new Promise((resolve) => { resolveWatch = resolve; }));
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<Consumer enabled />); });
    act(() => tree.unmount());
    await act(async () => { resolveWatch({ remove }); });
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('forwards inaccurate positions without blocking a subsequent accurate fix', async () => {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => { tree = renderer.create(<Consumer enabled />); });
    act(() => onChange({ coords: { latitude: -2.6, longitude: -54.9, accuracy: 1500 } }));
    act(() => onChange({ coords: { latitude: -2.60001, longitude: -54.9, accuracy: 15 } }));
    expect(onPosition).toHaveBeenCalledTimes(2);
    expect(onPosition).toHaveBeenNthCalledWith(1, expect.objectContaining({ accuracy: 1500 }));
    expect(onPosition).toHaveBeenNthCalledWith(2, expect.objectContaining({ accuracy: 15 }));
    act(() => tree.unmount());
  });

  it('stops when a web tab becomes hidden and does not resume on visibility alone', async () => {
    const oldPlatform = Object.getOwnPropertyDescriptor(Platform, 'OS');
    const oldDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
    const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const clearWatch = jest.fn();
    let webPosition!: (position: any) => void;
    const watchPosition = jest.fn((callback: (value: any) => void) => { webPosition = callback; return 123; });
    let visibilityHandler!: () => void;
    const documentStub = {
      visibilityState: 'visible',
      addEventListener: jest.fn((_name, callback) => { visibilityHandler = callback; }),
      removeEventListener: jest.fn(),
    };
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    Object.defineProperty(globalThis, 'document', { configurable: true, value: documentStub });
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { geolocation: { watchPosition, clearWatch } } });
    let tree!: renderer.ReactTestRenderer;
    try {
      const onInterrupted = jest.fn();
      await act(async () => { tree = renderer.create(<Consumer enabled onInterrupted={onInterrupted} />); });
      documentStub.visibilityState = 'hidden';
      act(() => visibilityHandler());
      expect(clearWatch).toHaveBeenCalledWith(123);
      expect(Location.watchPositionAsync).not.toHaveBeenCalled();
      act(() => webPosition(position(-2.6)));
      expect(onPosition).not.toHaveBeenCalled();
      expect(onInterrupted).toHaveBeenCalledTimes(1);
      documentStub.visibilityState = 'visible';
      act(() => visibilityHandler());
      expect(watchPosition).toHaveBeenCalledTimes(1);
      act(() => tree.unmount());
      expect(documentStub.removeEventListener).toHaveBeenCalled();
    } finally {
      if (oldPlatform) Object.defineProperty(Platform, 'OS', oldPlatform);
      if (oldDocument) Object.defineProperty(globalThis, 'document', oldDocument);
      else Reflect.deleteProperty(globalThis, 'document');
      if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
      else Reflect.deleteProperty(globalThis, 'navigator');
    }
  });

  it('stops observing and reports provider failure without exposing the error', async () => {
    let errorCallback!: (reason: string) => void;
    (Location.watchPositionAsync as jest.Mock).mockImplementationOnce(async (_options, _callback, onError) => {
      errorCallback = onError;
      return { remove };
    });
    const onError = jest.fn();
    let tree!: renderer.ReactTestRenderer;
    await act(async () => { tree = renderer.create(<Consumer enabled onError={onError} />); });
    act(() => errorCallback('provider failure'));
    expect(remove).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith();
    act(() => tree.unmount());
  });
});

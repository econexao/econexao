import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import * as Location from 'expo-location';

export interface TrackingPosition {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

export interface ForegroundLocationTrackingOptions {
  /** The caller must obtain current consent and OS permission before enabling. */
  enabled: boolean;
  onPosition: (position: TrackingPosition) => void;
  onError?: () => void;
  onInterrupted?: () => void;
  minIntervalMs?: number;
  minDistanceMeters?: number;
}

const distanceMeters = (a: TrackingPosition, b: TrackingPosition): number => {
  const radians = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * radians;
  const dLon = (b.longitude - a.longitude) * radians;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * radians) * Math.cos(b.latitude * radians) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
};

/** Foreground-only GPS subscription. Never requests permissions or calls routing APIs. */
export function useForegroundLocationTracking({
  enabled,
  onPosition,
  onError,
  onInterrupted,
  minIntervalMs = 30000,
  minDistanceMeters = 100,
}: ForegroundLocationTrackingOptions): { status: 'idle' | 'watching' | 'paused' | 'error' } {
  const [status, setStatus] = useState<'idle' | 'watching' | 'paused' | 'error'>('idle');
  const callbacks = useRef({ onPosition, onError, onInterrupted });
  callbacks.current = { onPosition, onError, onInterrupted };

  useEffect(() => {
    if (!enabled) {
      setStatus('idle');
      return;
    }
    let stopped = false;
    let generation = 0;
    let subscription: Location.LocationSubscription | null = null;
    let previous: { position: TrackingPosition; time: number } | null = null;
    let starting = false;
    let interrupted = false;
    const visible = () => AppState.currentState !== 'background' && AppState.currentState !== 'inactive'
      && (Platform.OS !== 'web' || typeof document === 'undefined' || document.visibilityState !== 'hidden');

    const stop = () => {
      generation += 1;
      starting = false;
      subscription?.remove();
      subscription = null;
      previous = null;
    };

    const start = () => {
      if (stopped || interrupted || !visible() || starting || subscription) return;
      starting = true;
      const current = ++generation;
      const handlePosition = (result: { coords: TrackingPosition }) => {
          if (stopped || current !== generation || !visible()) return;
          const { latitude, longitude, accuracy } = result.coords;
          if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return;
          const position = { latitude, longitude, accuracy };
          if (accuracy === null || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 1000) {
            callbacks.current.onPosition(position);
            return;
          }
          const now = Date.now();
          if (previous && (now - previous.time < minIntervalMs || distanceMeters(previous.position, position) < minDistanceMeters)) return;
          previous = { position, time: now };
          callbacks.current.onPosition(position);
        };
      const handleError = () => {
          if (stopped || current !== generation) return;
          interrupted = true;
          stop();
          setStatus('error');
          callbacks.current.onError?.();
        };
      if (Platform.OS === 'web') {
        try {
          if (typeof navigator === 'undefined' || !navigator.geolocation) throw new Error('Location unavailable');
          const geolocation = navigator.geolocation;
          const watchId = geolocation.watchPosition(handlePosition, handleError, {
            enableHighAccuracy: false, maximumAge: 0, timeout: 20000,
          });
          if (stopped || current !== generation || !visible()) { geolocation.clearWatch(watchId); return; }
          subscription = { remove: () => geolocation.clearWatch(watchId) };
          starting = false;
          setStatus('watching');
        } catch { handleError(); }
        return;
      }
      void Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, timeInterval: minIntervalMs, distanceInterval: minDistanceMeters },
        handlePosition,
        handleError
      ).then((watch) => {
        if (stopped || current !== generation || !visible()) { watch.remove(); return; }
        starting = false;
        subscription = watch;
        setStatus('watching');
      }).catch(() => {
        if (stopped || current !== generation) return;
        stop();
        interrupted = true;
        setStatus('error');
        callbacks.current.onError?.();
      });
    };

    const syncVisibility = () => {
      if (!visible() && !interrupted) {
        interrupted = true;
        stop();
        setStatus('paused');
        callbacks.current.onInterrupted?.();
      }
    };
    const appListener = AppState.addEventListener('change', syncVisibility);
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('visibilitychange', syncVisibility);
    if (visible()) start(); else syncVisibility();
    return () => {
      stopped = true;
      stop();
      appListener.remove();
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, [enabled, minIntervalMs, minDistanceMeters]);
  return { status };
}

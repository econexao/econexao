import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { RoutePreviewData } from '../../api/types';
import type { MapCoordinate } from './MapAdapter.types';

type Props = {
  route: RoutePreviewData;
  userLocation: MapCoordinate | null;
  onMapLoaded?: () => void;
};
const mapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_BROWSER_KEY;
let mapsPromise: Promise<any> | null = null;
let mapsAuthFailed = false;

function loadMaps(): Promise<any> {
  if (!mapsKey) return Promise.reject(new Error('Mapa indisponível neste ambiente.'));
  if (mapsAuthFailed) return Promise.reject(new Error('A autenticação do mapa falhou.'));
  if (mapsPromise) return mapsPromise;
  mapsPromise = new Promise((resolve, reject) => {
    const scope = window as any;
    if (scope.google?.maps?.geometry?.encoding) return resolve(scope.google.maps);
    const script = document.createElement('script');
    const callback = `econexaoMapsReady${Date.now()}`;
    const timeout = window.setTimeout(() => fail(), 15000);
    function fail() {
      window.clearTimeout(timeout);
      delete scope[callback];
      script.remove();
      mapsPromise = null;
      reject(new Error('Não foi possível carregar o mapa.'));
    }
    scope[callback] = () => {
      window.clearTimeout(timeout);
      delete scope[callback];
      if (!scope.google?.maps?.geometry?.encoding) return fail();
      resolve(scope.google.maps);
    };
    script.onerror = fail;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsKey)}&libraries=geometry&loading=async&callback=${callback}`;
    script.async = true;
    document.head.appendChild(script);
  });
  return mapsPromise;
}

export function GoogleNavigationMap({ route, userLocation, onMapLoaded }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const maps = useRef<any>(null);
  const line = useRef<any>(null);
  const marker = useRef<any>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const hasPolyline = Boolean(route.encoded_polyline);

  useEffect(() => {
    let cancelled = false;
    let authFailed = false;
    const scope = window as any;
    const previousAuthFailure = scope.gm_authFailure;
    const authFailure = () => {
      authFailed = true;
      mapsAuthFailed = true;
      if (!cancelled) setStatus('error');
    };
    scope.gm_authFailure = authFailure;
    setStatus('loading');
    if (!hasPolyline) setStatus('error');
    else loadMaps().then((api) => {
      if (cancelled || authFailed || !element.current) return;
      maps.current = api;
      map.current = new api.Map(element.current, {
        center: { lat: -3.2, lng: -52.2 }, zoom: 12,
        mapTypeControl: false, streetViewControl: false, fullscreenControl: false,
        clickableIcons: false, gestureHandling: 'greedy',
      });
      setStatus('ready');
    }).catch(() => { if (!cancelled) setStatus('error'); });
    return () => { cancelled = true; if (scope.gm_authFailure === authFailure) scope.gm_authFailure = previousAuthFailure; line.current?.setMap(null); marker.current?.setMap(null); line.current = null; marker.current = null; map.current = null; };
  }, [attempt, hasPolyline]);

  useEffect(() => {
    if (status !== 'ready' || !map.current || !maps.current) return;
    const api = maps.current;
    line.current?.setMap(null);
    if (!route.encoded_polyline) { setStatus('error'); return; }
    let routeDrawn = false;
    try {
      const path = api.geometry.encoding.decodePath(route.encoded_polyline);
      if (path.length < 2) throw new Error('empty route');
      line.current = new api.Polyline({ map: map.current, path, strokeColor: '#1769e0', strokeOpacity: 0.95, strokeWeight: 6 });
      const bounds = new api.LatLngBounds();
      path.forEach((point: any) => bounds.extend(point));
      map.current.fitBounds(bounds, { top: 230, left: 40, right: 40, bottom: 40 });
      routeDrawn = true;
    } catch { setStatus('error'); }
    let tilesListener: { remove: () => void } | undefined;
    if (onMapLoaded && routeDrawn) {
      try {
        tilesListener = api.event?.addListenerOnce(map.current, 'tilesloaded', () => {
          if (!mapsAuthFailed) onMapLoaded();
        });
      } catch {
        // Map rendering is independent of usage telemetry.
      }
    }
    return () => {
      tilesListener?.remove();
      line.current?.setMap(null);
    };
  }, [route.encoded_polyline, status, onMapLoaded]);

  useEffect(() => {
    if (status !== 'ready' || !map.current || !maps.current || !userLocation) return;
    const position = { lat: userLocation.latitude, lng: userLocation.longitude };
    if (!marker.current) marker.current = new maps.current.Marker({ map: map.current, position, title: 'Sua localização' });
    else marker.current.setPosition(position);
  }, [status, userLocation]);

  return <View style={styles.container}>
    {React.createElement('div', { ref: element, style: { width: '100%', height: '100%' }, 'aria-label': 'Mapa Google com trajeto e localização' })}
    {status !== 'ready' && <View style={styles.message} accessibilityLiveRegion="polite">
      {status === 'loading' ? <><ActivityIndicator /><Text>Carregando mapa...</Text></> : <><Text accessibilityRole="alert">Não foi possível exibir o mapa do trajeto.</Text><TouchableOpacity accessibilityRole="button" accessibilityLabel="Tentar carregar mapa novamente" onPress={() => setAttempt((n) => n + 1)}><Text style={styles.retry}>Tentar novamente</Text></TouchableOpacity></>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 300 },
  message: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#f2f5ef', padding: 24 },
  retry: { color: '#315e24', fontWeight: '700', padding: 12 },
});

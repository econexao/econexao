import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import { Platform } from 'react-native';

type RouteDestination = 'map' | 'catalog';

export function routeSlugFromSegment(segment: string): string {
  return segment.startsWith('~') ? segment.slice(1) : `rota-${segment}`;
}

export function routeHref(id: string, slug?: string | null, destination?: RouteDestination): string {
  let path = `/route/${encodeURIComponent(id)}`;
  if (Platform.OS === 'web' && slug) {
    const shortName = slug.startsWith('rota-') ? slug.slice(5) : '';
    const segment = /^[a-z0-9-]+$/.test(shortName) ? shortName : `~${slug}`;
    path = `/rota/${encodeURIComponent(segment)}`;
  }
  return destination ? `${path}/${destination}` : path;
}

export function useCanonicalRouteUrl(id: string, slug?: string, destination?: RouteDestination) {
  const router = useRouter();
  useEffect(() => {
    if (Platform.OS !== 'web' || !id || !slug || typeof window === 'undefined') return;
    const legacyPath = `/route/${encodeURIComponent(id)}${destination ? `/${destination}` : ''}`;
    const { pathname, search, hash } = window.location;
    if (pathname.replace(/\/$/, '') === legacyPath) {
      router.replace(`${routeHref(id, slug, destination)}${search}${hash}`);
    }
  }, [destination, id, router, slug]);
}

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

import { recordUsageEvent, type RouteUsageEvent } from '../api/usageTelemetry';

export function useRouteUsage(eventType: RouteUsageEvent, routeId: string, ready?: boolean): () => void {
  const route = useMemo(() => ({ id: routeId }), [routeId]);
  const focused = useRef(false);
  const activeRoute = useRef<typeof route | null>(route);
  const readyRoute = useRef<typeof route | null>(null);
  const countedRoute = useRef<typeof route | null>(null);

  useLayoutEffect(() => {
    activeRoute.current = route;
    return () => {
      activeRoute.current = null;
    };
  }, [route]);

  const recordReadyRoute = useCallback(() => {
    if (!route.id || activeRoute.current !== route) return;
    readyRoute.current = route;
    if (focused.current && countedRoute.current !== route) {
      countedRoute.current = route;
      recordUsageEvent({ event_type: eventType, route_id: route.id });
    }
  }, [eventType, route]);

  useEffect(() => {
    if (ready) recordReadyRoute();
    else if (ready === false) readyRoute.current = null;
  }, [ready, recordReadyRoute]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    if (readyRoute.current === route) recordReadyRoute();
    return () => {
      focused.current = false;
      // Preserve deduplication when React immediately replays effects in development.
      void Promise.resolve().then(() => {
        if (!focused.current) countedRoute.current = null;
      });
    };
  }, [recordReadyRoute, route]));

  return recordReadyRoute;
}

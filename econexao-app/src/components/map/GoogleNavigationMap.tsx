import React from 'react';
import type { RoutePreviewData } from '../../api/types';
import type { MapCoordinate } from './MapAdapter.types';
import { GoogleRoutesMapNotice } from '../routes/GoogleRoutesMapNotice';

export function GoogleNavigationMap({ route }: {
  route: RoutePreviewData;
  userLocation: MapCoordinate | null;
  onMapLoaded?: () => void;
}) {
  return <GoogleRoutesMapNotice distanceMeters={route.distance_m} durationSeconds={route.duration_s} />;
}

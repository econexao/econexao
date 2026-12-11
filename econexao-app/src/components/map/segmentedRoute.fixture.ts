import type { RouteGeometry } from '../../api/types';

// Synthetic coordinates for the two disconnected roads in adapter and screen tests.
export const segmentedGeometry: RouteGeometry = {
  id: '33333333-3333-4333-8333-333333333333',
  route_origin_id: '44444444-4444-4444-8444-444444444444',
  provider: 'osrm',
  geojson: null,
  segments: [
    {
      mode: 'road', start_name: 'Origem', end_name: 'Rampa A',
      geojson: { type: 'LineString', coordinates: [[-54.99, -2.64], [-54.95, -2.63]] },
      distance_m: 5100, duration_s: 600,
    },
    {
      mode: 'ferry', start_name: 'Rampa A', end_name: 'Rampa B',
      geojson: null, distance_m: null, duration_s: null,
    },
    {
      mode: 'road', start_name: 'Rampa B', end_name: 'Vila Socorro',
      geojson: { type: 'LineString', coordinates: [[-54.9, -2.61], [-54.89, -2.6]] },
      distance_m: 1600, duration_s: 240,
    },
  ],
};

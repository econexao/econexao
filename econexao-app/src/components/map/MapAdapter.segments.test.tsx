import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { MapAdapter as NativeMap } from './MapAdapter.native';
import { MapAdapter as WebMap } from './MapAdapter.web';
import { segmentedGeometry } from './segmentedRoute.fixture';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('../../hooks/useReducedMotion', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-maps', () => ({
  __esModule: true, default: 'MapView', Marker: 'MapMarker', Polyline: 'MapLine',
}));
jest.mock('leaflet/dist/leaflet.css', () => ({}));
jest.mock('leaflet', () => ({ divIcon: (options: unknown) => options }));
jest.mock('react-leaflet', () => {
  const map = {
    getContainer: () => null,
    getBounds: () => ({
      getNorth: () => 90, getSouth: () => -90, getWest: () => -180, getEast: () => 180,
    }),
  };
  return {
    MapContainer: 'MapView', Marker: 'MapMarker', Polyline: 'MapLine', TileLayer: 'TileLayer',
    useMap: () => map, useMapEvents: jest.fn(),
  };
});

it.each([
  { platform: 'web', Adapter: WebMap },
  { platform: 'native', Adapter: NativeMap },
])('draws separate roads and two ferry ramps on $platform', ({ platform, Adapter }) => {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <Adapter geometry={segmentedGeometry} pins={[]} onSelectActor={jest.fn()} showControls={false} />
    );
  });
  const lines = tree.root.findAll((node) => String(node.type) === 'MapLine');
  const markers = tree.root.findAll((node) => String(node.type) === 'MapMarker');
  const paths = lines.map(({ props }) => platform === 'web' ? props.positions :
    props.coordinates.map((coord: { latitude: number; longitude: number }) => [coord.latitude, coord.longitude]));
  expect(paths).toEqual([
    [[-2.64, -54.99], [-2.63, -54.95]],
    [[-2.61, -54.9], [-2.6, -54.89]],
  ]);
  expect(markers).toHaveLength(4);
  expect(markers.map((node) => node.props.title)).toEqual(expect.arrayContaining([
    'Embarque na balsa em Rampa A', 'Desembarque da balsa em Rampa B',
  ]));
  act(() => tree.unmount());
});

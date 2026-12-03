import React from 'react';
import renderer, { act } from 'react-test-renderer';
import type { RoutePreviewData } from '../../api/types';

process.env.EXPO_PUBLIC_GOOGLE_MAPS_BROWSER_KEY = 'fixture-browser-key';
const { GoogleNavigationMap } = require('./GoogleNavigationMap.web');

describe('GoogleNavigationMap', () => {
  it('does not load a billable map when the route has no polyline', async () => {
    const Map = jest.fn();
    (global as any).window = { google: { maps: { Map } } };
    let tree: renderer.ReactTestRenderer;
    await act(async () => { tree = renderer.create(<GoogleNavigationMap route={{ encoded_polyline: null } as RoutePreviewData} userLocation={null} />, { createNodeMock: () => ({}) }); });
    expect(Map).not.toHaveBeenCalled();
    expect(tree!.root.findByProps({ accessibilityRole: 'alert' })).toBeDefined();
    await act(async () => { tree!.unmount(); });
  });

  it('draws the Google route and updates the marker without creating another map', async () => {
    const setPosition = jest.fn();
    const setMap = jest.fn();
    const fitBounds = jest.fn();
    const Map = jest.fn().mockImplementation(() => ({ fitBounds }));
    const Polyline = jest.fn().mockImplementation(() => ({ setMap }));
    const Marker = jest.fn().mockImplementation(() => ({ setMap, setPosition }));
    const decodePath = jest.fn().mockReturnValue([{ lat: 1 }, { lat: 2 }]);
    const remove = jest.fn();
    const addListenerOnce = jest.fn((_map: unknown, _event: string, _listener: () => void) => ({ remove }));
    const onMapLoaded = jest.fn();
    (global as any).window = { google: { maps: { Map, Polyline, Marker, LatLngBounds: jest.fn().mockImplementation(() => ({ extend: jest.fn() })), geometry: { encoding: { decodePath } }, event: { addListenerOnce } } } };
    const route = { encoded_polyline: 'fixture-polyline' } as RoutePreviewData;
    let tree: renderer.ReactTestRenderer;
    await act(async () => { tree = renderer.create(<GoogleNavigationMap route={route} userLocation={{ latitude: 1, longitude: 2 }} onMapLoaded={onMapLoaded} />, { createNodeMock: () => ({}) }); });
    expect(decodePath).toHaveBeenCalledWith('fixture-polyline');
    expect(Polyline).toHaveBeenCalledTimes(1);
    expect(Marker).toHaveBeenCalledTimes(1);
    expect(onMapLoaded).not.toHaveBeenCalled();
    expect(addListenerOnce).toHaveBeenCalledWith(expect.anything(), 'tilesloaded', expect.any(Function));
    const notifyTilesLoaded = addListenerOnce.mock.calls[0][2];
    notifyTilesLoaded();
    expect(onMapLoaded).toHaveBeenCalledTimes(1);
    await act(async () => { tree!.update(<GoogleNavigationMap route={route} userLocation={{ latitude: 3, longitude: 4 }} onMapLoaded={onMapLoaded} />); });
    expect(Map).toHaveBeenCalledTimes(1);
    expect(addListenerOnce).toHaveBeenCalledTimes(1);
    expect(setPosition).toHaveBeenCalledWith({ lat: 3, lng: 4 });
    await act(async () => { tree!.unmount(); });
    expect(setMap).toHaveBeenCalledWith(null);
    expect(remove).toHaveBeenCalledTimes(1);
  });
});

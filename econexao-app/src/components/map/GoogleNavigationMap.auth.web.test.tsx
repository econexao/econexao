import React from 'react';
import renderer, { act } from 'react-test-renderer';
import type { RoutePreviewData } from '../../api/types';

process.env.EXPO_PUBLIC_GOOGLE_MAPS_BROWSER_KEY = 'fixture-browser-key';
const { GoogleNavigationMap } = require('./GoogleNavigationMap.web');

it('keeps the error visible if Google rejects the key before the script callback', async () => {
  const Map = jest.fn();
  const fakeWindow: any = { setTimeout, clearTimeout };
  const script: any = { remove: jest.fn() };
  const fakeDocument = { createElement: jest.fn().mockReturnValue(script), head: { appendChild: jest.fn() } };
  (global as any).window = fakeWindow;
  (global as any).document = fakeDocument;
  const route = { encoded_polyline: 'fixture-polyline' } as RoutePreviewData;
  let tree: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<GoogleNavigationMap route={route} userLocation={null} />, { createNodeMock: () => ({}) });
  });
  const callback = new URL(script.src).searchParams.get('callback');
  expect(callback).toBeTruthy();
  await act(async () => {
    fakeWindow.gm_authFailure();
    fakeWindow.google = { maps: { Map, geometry: { encoding: {} } } };
    fakeWindow[callback!]();
  });
  expect(Map).not.toHaveBeenCalled();
  expect(tree!.root.findByProps({ accessibilityRole: 'alert' }).props.children).toContain('Não foi possível exibir');
  await act(async () => { tree!.root.findByProps({ accessibilityLabel: 'Tentar carregar mapa novamente' }).props.onPress(); });
  expect(Map).not.toHaveBeenCalled();
  expect(tree!.root.findByProps({ accessibilityRole: 'alert' })).toBeDefined();
  await act(async () => { tree!.unmount(); });
});

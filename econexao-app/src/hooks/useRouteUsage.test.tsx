import React from 'react';
import renderer, { act } from 'react-test-renderer';

import { recordUsageEvent, type RouteUsageEvent } from '../api/usageTelemetry';
import { useRouteUsage } from './useRouteUsage';

let mockFocused = true;
jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => {
    require('react').useEffect(() => mockFocused ? callback() : undefined, [callback, mockFocused]);
  },
}));
jest.mock('../api/usageTelemetry', () => ({ recordUsageEvent: jest.fn() }));

describe('route visit telemetry', () => {
  let tree: renderer.ReactTestRenderer;
  let reportLoaded: () => void;

  function Visit({ routeId, eventType, ready }: { routeId: string; eventType: RouteUsageEvent; ready?: boolean }) {
    reportLoaded = useRouteUsage(eventType, routeId, ready);
    return null;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    mockFocused = true;
  });

  afterEach(async () => {
    await act(async () => tree.unmount());
  });

  it('counts a detail only after data is available and only once per focused visit', async () => {
    const visit = (ready: boolean) => <Visit routeId="route-1" eventType="route_detail_opened" ready={ready} />;
    await act(async () => { tree = renderer.create(visit(false)); });
    expect(recordUsageEvent).not.toHaveBeenCalled();
    await act(async () => tree.update(visit(true)));
    await act(async () => tree.update(visit(true)));
    expect(recordUsageEvent).toHaveBeenCalledTimes(1);
    expect(recordUsageEvent).toHaveBeenCalledWith({ event_type: 'route_detail_opened', route_id: 'route-1' });

    mockFocused = false;
    await act(async () => tree.update(visit(true)));
    mockFocused = true;
    await act(async () => tree.update(visit(true)));
    expect(recordUsageEvent).toHaveBeenCalledTimes(2);
  });

  it('waits for the map callback and ignores duplicate tile notifications', async () => {
    await act(async () => { tree = renderer.create(<Visit routeId="route-1" eventType="route_map_loaded" />); });
    expect(recordUsageEvent).not.toHaveBeenCalled();
    await act(async () => {
      reportLoaded();
      reportLoaded();
    });
    expect(recordUsageEvent).toHaveBeenCalledTimes(1);

    const staleCallback = reportLoaded;
    await act(async () => tree.update(<Visit routeId="route-2" eventType="route_map_loaded" />));
    await act(async () => staleCallback());
    expect(recordUsageEvent).toHaveBeenCalledTimes(1);
    await act(async () => reportLoaded());
    expect(recordUsageEvent).toHaveBeenLastCalledWith({ event_type: 'route_map_loaded', route_id: 'route-2' });

    await act(async () => tree.update(<Visit routeId="route-1" eventType="route_map_loaded" />));
    await act(async () => staleCallback());
    expect(recordUsageEvent).toHaveBeenCalledTimes(2);
    await act(async () => reportLoaded());
    expect(recordUsageEvent).toHaveBeenLastCalledWith({ event_type: 'route_map_loaded', route_id: 'route-1' });
    expect(recordUsageEvent).toHaveBeenCalledTimes(3);
  });
});

import React from 'react';
import { Modal, TouchableOpacity, Alert, AccessibilityInfo, Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { useLocalSearchParams, useRouter } from 'expo-router';

import MapScreen from '../../../app/route/[routeId]/map';
import { segmentedGeometry } from './segmentedRoute.fixture';
import {
  useActorCategoriesQuery,
  useRouteActorsQuery,
  useRouteDetailQuery,
  useRouteMapQuery,
} from '../../hooks/queries';
import { hasValidLocationConsent, saveLocationConsent } from '../../auth/locationConsent';

import * as Location from 'expo-location';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: () => null,
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  useRouter: jest.fn(),
  useFocusEffect: (callback: () => void | (() => void)) => require('react').useEffect(callback, [callback]),
}));

jest.mock('../../hooks/queries', () => ({
  useActorCategoriesQuery: jest.fn(),
  useRouteActorsQuery: jest.fn(),
  useRouteMapQuery: jest.fn(),
  useRouteDetailQuery: jest.fn(() => ({ data: undefined })),
}));

jest.mock('../../auth/locationConsent', () => ({
  hasValidLocationConsent: jest.fn(),
  saveLocationConsent: jest.fn(),
  subscribeLocationConsentRevocation: jest.fn(() => () => {}),
  LOCATION_CONSENT_STORAGE_KEY: 'econexao_location_consent_v1',
  CURRENT_LOCATION_POLICY_VERSION: '2026-12-03',
}));

jest.mock('../../hooks/useForegroundLocationTracking', () => ({
  useForegroundLocationTracking: jest.fn(() => ({ status: 'idle' })),
}));

jest.mock('@tanstack/react-query', () => {
  const actual = jest.requireActual('@tanstack/react-query');
  return {
    ...actual,
    useQueryClient: jest.fn(),
  };
});

jest.mock('../../state/useAppContext', () => {
  const { initialAppState } = require('../../state/appReducer');
  return {
    useAppContext: jest.fn().mockReturnValue({
      state: {
        ...initialAppState,
        featureFlags: { ...initialAppState.featureFlags, dynamicRouting: true },
      },
      dispatch: jest.fn(),
    }),
  };
});

jest.mock('../common/AppHeader', () => ({
  AppHeader: () => null,
}));

jest.mock('../common/GooglePlacePhoto', () => {
  const React = require('react');
  const { View, Text } = require('react-native');
  return {
    GooglePlacePhoto: ({ actorId, alt }: { actorId: string; alt?: string }) => (
      <View accessibilityLabel={alt || `Foto de ${actorId}`}>
        <Text>Foto do Google</Text>
      </View>
    ),
  };
});

jest.mock('../../api/client', () => {
  class ApiClientError extends Error {
    status?: number;
    constructor(message: string, status = 500) {
      super(message);
      this.status = status;
    }
  }
  return {
    ApiClientError,
    apiClient: {
      configureAuth: jest.fn(),
      getActorGooglePhoto: jest.fn().mockResolvedValue({
        data: {
          proxy_url: '/api/v1/places/photos/test-token',
          expires_at: 9999999999,
          author_attributions: [{ display_name: 'Fotógrafo Google', uri: 'https://maps.google.com' }],
          google_maps_uri: 'https://maps.google.com/place',
        },
      }),
      previewRoute: jest.fn().mockResolvedValue({
        data: {
          provider: 'google_routes',
          distance_m: 10000,
          duration_s: 600,
          bounds: { min_lat: -2.5, max_lat: -2.4, min_lng: -54.9, max_lng: -54.7 },
          geojson: { type: 'LineString', coordinates: [[-54.7083, -2.4431], [-54.9, -2.5]] },
        },
      }),
    },
  };
});

jest.mock('./MapAdapter', () => {
  const React = require('react');
  const { TouchableOpacity, Text, View } = require('react-native');

  return {
    MapAdapter: ({
      onSelectActor,
      bounds,
      selectionMode,
      onSelectCoordinate,
      selectedCoordinate,
      userLocation,
    }: {
      onSelectActor: (actorId: string) => void;
      bounds?: unknown;
      selectionMode?: boolean;
      onSelectCoordinate?: (coord: any) => void;
      selectedCoordinate?: any;
      userLocation?: any;
    }) => (
      <View>
        <Text accessibilityLabel="Bounds ativos do mapa">{JSON.stringify(bounds)}</Text>
        {userLocation && (
          <Text accessibilityLabel="Localização do usuário renderizada no mapa">
            {JSON.stringify(userLocation)}
          </Text>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Selecionar pin Pousada Pindobal"
          onPress={() => onSelectActor('actor-1')}
        >
          <Text>Pin</Text>
        </TouchableOpacity>
        {selectionMode && onSelectCoordinate && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Clicar no mapa para selecionar coordenada"
            onPress={() => onSelectCoordinate({ latitude: -2.4431, longitude: -54.7083 })}
          >
            <Text>Map Click Area</Text>
          </TouchableOpacity>
        )}
      </View>
    ),
  };
});

describe('MapScreen actor sheet (ECO-0905)', () => {
  const push = jest.fn();
  let currentRenderer: TestRenderer.ReactTestRenderer | null = null;

  afterEach(async () => {
    if (currentRenderer) {
      await act(async () => {
        try {
          currentRenderer?.unmount();
        } catch {}
      });
      currentRenderer = null;
    }
    jest.clearAllTimers();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouteDetailQuery as jest.Mock).mockReturnValue({ data: { slug: 'rota-pindobal' } });
    (hasValidLocationConsent as jest.Mock).mockResolvedValue(true);

    (useRouter as jest.Mock).mockReturnValue({ push, back: jest.fn() });
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      routeId: 'route-pindobal',
      originId: 'origin-porto',
    });
    (useRouteMapQuery as jest.Mock).mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        route_id: 'route-pindobal',
        origin_id: 'origin-porto',
        geometry: null,
        bounds: { min_lat: -2.7, max_lat: -2.5, min_lng: -55, max_lng: -54.8 },
        pins: [
          {
            id: 'pin-1',
            actor_id: 'actor-1',
            name: 'Pousada Pindobal',
            category_slug: 'hospedagem',
            category_label: 'Hospedagem',
            type_slug: 'casa_temporada',
            type_label: 'Casa de Temporada & Camping',
            color: '#2563EB',
            icon: 'home',
            latitude: -2.5,
            longitude: -54.9,
            distance_from_origin_m: 1500,
          },
        ],
        legend: [
          {
            category_slug: 'hospedagem',
            label: 'Hospedagem',
            color: '#2563EB',
            icon: 'bed',
            count: 1,
          },
        ],
      },
      refetch: jest.fn(),
    });
    (useActorCategoriesQuery as jest.Mock).mockReturnValue({
      data: [
        {
          id: 'cat-1',
          slug: 'hospedagem',
          label: 'Hospedagem',
          color: '#2563EB',
          icon: 'bed',
          sort_order: 3,
        },
      ],
    });
    (useRouteActorsQuery as jest.Mock).mockReturnValue({
      data: {
        data: [
          {
            id: 'actor-1',
            name: 'Pousada Pindobal',
            category_slug: 'hospedagem',
            category_label: 'Hospedagem',
            address: 'Praia de Pindobal',
          },
        ],
      },
    });
    const { useAppContext } = require('../../state/useAppContext');
    const { initialAppState } = require('../../state/appReducer');
    (useAppContext as jest.Mock).mockReturnValue({
      state: {
        ...initialAppState,
        featureFlags: { ...initialAppState.featureFlags, dynamicRouting: true },
      },
      dispatch: jest.fn(),
    });
    const { useQueryClient } = require('@tanstack/react-query');
    (useQueryClient as jest.Mock).mockReturnValue({
      getQueryData: jest.fn().mockReturnValue(null),
      setQueryData: jest.fn(),
    });
  });

  it('abre card flutuante acessível ao selecionar ponto e fecha pelo botão fechar', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      currentRenderer = renderer = TestRenderer.create(<MapScreen />);
    });

    const root = renderer.root;
    const pin = root.find(
      (node) => node.props.accessibilityLabel === 'Selecionar pin Pousada Pindobal'
    );

    await act(async () => pin.props.onPress());

    const floatingCard = root.find(
      (node) => node.props.accessibilityRole === 'summary' && node.props.accessibilityLabel?.includes('Pousada Pindobal')
    );
    expect(floatingCard).toBeDefined();

    const sheetTexts = floatingCard.findAllByType(require('react-native').Text);
    const categoryTag = sheetTexts.find((t) => t.props.children === 'HOSPEDAGEM');
    expect(categoryTag).toBeDefined();

    const closeBtn = root.find(
      (node) => node.props.accessibilityLabel === 'Fechar detalhes do ponto'
    );
    await act(async () => closeBtn.props.onPress());

    const closedCard = root.findAll(
      (node) => node.props.accessibilityRole === 'summary' && node.props.accessibilityLabel?.includes('Pousada Pindobal')
    );
    expect(closedCard.length).toBe(0);
    expect(push).not.toHaveBeenCalled();
  });

  it('renderiza a legenda contratual com contagem sem consultar categorias globais', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      currentRenderer = renderer = TestRenderer.create(<MapScreen />);
    });

    const labels = renderer.root.findAllByType(require('react-native').Text)
      .map((node) => node.props.children);
    expect(labels).toContain('Hospedagem (1)');
    expect(useActorCategoriesQuery).not.toHaveBeenCalled();
  });

  it('mostra loading, erro com retry e vazio sem pins', async () => {
    (useRouteMapQuery as jest.Mock).mockReturnValueOnce({ isPending: true });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { currentRenderer = renderer = TestRenderer.create(<MapScreen />); });
    expect(renderer.root.findAllByType(require('react-native').Text)
      .some((node) => node.props.children === 'Carregando mapa da rota...')).toBe(true);
    await act(async () => { renderer.unmount(); });

    const refetch = jest.fn();
    (useRouteMapQuery as jest.Mock).mockReturnValueOnce({ isPending: false, isError: true, refetch });
    await act(async () => { currentRenderer = renderer = TestRenderer.create(<MapScreen />); });
    const retry = renderer.root.find((node) => node.props.accessibilityLabel === 'Tentar Novamente');
    await act(async () => retry.props.onPress());
    expect(refetch).toHaveBeenCalledTimes(1);
    await act(async () => { renderer.unmount(); });

    (useRouteMapQuery as jest.Mock).mockReturnValueOnce({
      isPending: false,
      isError: false,
      data: { route_id: 'route-pindobal', origin_id: 'origin-porto', geometry: null, bounds: { min_lat: -2.7, max_lat: -2.5, min_lng: -55, max_lng: -54.8 }, pins: [], legend: [] },
      refetch,
    });
    await act(async () => { currentRenderer = renderer = TestRenderer.create(<MapScreen />); });
    expect(renderer.root.findAllByType(require('react-native').Text)
      .some((node) => node.props.children === 'Nenhum ponto nesta rota')).toBe(true);
  });

  it('apresenta estado de carregamento prolongado acessível durante cold start do Render', async () => {
    jest.useFakeTimers();
    let renderer: TestRenderer.ReactTestRenderer | null = null;
    try {
      (useRouteMapQuery as jest.Mock).mockReturnValue({ isPending: true });
      await act(async () => {
        renderer = TestRenderer.create(<MapScreen />);
      });

      expect(renderer!.root.findAllByType(require('react-native').Text)
        .some((node) => node.props.children === 'Carregando mapa da rota...')).toBe(true);

      await act(async () => {
        jest.advanceTimersByTime(4500);
      });

      expect(renderer!.root.findAllByType(require('react-native').Text)
        .some((node) => node.props.children === 'Servidor de staging iniciando; isso pode levar alguns segundos.')).toBe(true);
    } finally {
      if (renderer) {
        await act(async () => {
          (renderer as TestRenderer.ReactTestRenderer).unmount();
        });
      }
      jest.clearAllTimers();
      jest.useRealTimers();
    }
  });

  it('suporta 175 pins preservando limite de 200, legenda e contagens consistentes', async () => {
    const pins175 = Array.from({ length: 175 }, (_, i) => ({
      id: `pin-${i + 1}`,
      actor_id: `actor-${i + 1}`,
      name: `Ponto ${i + 1}`,
      category_slug: i < 100 ? 'hospedagem' : 'alimentacao',
      category_label: i < 100 ? 'Hospedagem' : 'Alimentação',
      color: i < 100 ? '#2563EB' : '#D97706',
      icon: i < 100 ? 'bed' : 'utensils',
      latitude: -2.5 + (i * 0.001),
      longitude: -54.9 + (i * 0.001),
      layer: 'route_corridor',
    }));

    (useRouteMapQuery as jest.Mock).mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        route_id: 'route-pindobal',
        origin_id: 'origin-porto',
        geometry: null,
        bounds: { min_lat: -2.7, max_lat: -2.3, min_lng: -55, max_lng: -54.7 },
        city_bounds: { min_lat: -2.8, max_lat: -2.2, min_lng: -55.2, max_lng: -54.5 },
        pins: pins175,
        legend: [
          { category_slug: 'hospedagem', label: 'Hospedagem', color: '#2563EB', icon: 'bed', count: 100, sort_order: 1 },
          { category_slug: 'alimentacao', label: 'Alimentação', color: '#D97706', icon: 'utensils', count: 75, sort_order: 2 },
        ],
      },
      refetch: jest.fn(),
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      currentRenderer = renderer = TestRenderer.create(<MapScreen />);
    });

    const labels = renderer.root.findAllByType(require('react-native').Text)
      .map((node) => node.props.children);
    expect(labels).toContain('Hospedagem (100)');
    expect(labels).toContain('Alimentação (75)');
    expect(renderer.root.findAllByType(require('react-native').Text)
      .some((node) => node.props.children === 'Mapa temporariamente indisponível')).toBe(false);
  });

  it.each([
    ['OFFLINE', 'Mapa indisponível offline'],
    ['TIMEOUT', 'O mapa demorou para responder'],
  ])('expõe estado %s com retry acessível', async (code, expectedTitle) => {
    const refetch = jest.fn();
    (useRouteMapQuery as jest.Mock).mockReturnValue({
      isPending: false,
      isError: true,
      error: { code },
      refetch,
    });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { currentRenderer = renderer = TestRenderer.create(<MapScreen />); });
    expect(renderer.root.findAllByType(require('react-native').Text)
      .some((node) => node.props.children === expectedTitle)).toBe(true);
    const retry = renderer.root.find((node) => node.props.accessibilityLabel === 'Tentar Novamente');
    await act(async () => retry.props.onPress());
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('desabilita modo cidade sem city_bounds em vez de reutilizar bounds da rota', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { currentRenderer = renderer = TestRenderer.create(<MapScreen />); });
    const cityButton = renderer.root.find(
      (node) => node.props.accessibilityLabel === 'Modo de visualização da cidade'
    );
    expect(cityButton.props.accessibilityState).toEqual({ selected: false, disabled: true });
    expect(renderer.root.findAllByType(require('react-native').Text)
      .some((node) => node.props.children === 'A visualização da cidade não está disponível para esta origem.')).toBe(true);
  });

  it('rejeita metadata inválida com retry em vez de renderizar fallback', async () => {
    const refetch = jest.fn();
    (useRouteMapQuery as jest.Mock).mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        route_id: 'route-pindobal', origin_id: 'origin-porto', geometry: null, bounds: null,
        pins: [{ id: 'pin-1', actor_id: 'actor-1', name: 'Inválido', category_slug: 'hospedagem', category_label: 'Hospedagem', color: 'blue', icon: 'bed', latitude: -2.5, longitude: -54.9 }],
        legend: [{ category_slug: 'hospedagem', label: 'Hospedagem', color: 'blue', icon: 'bed', count: 1, sort_order: 1 }],
      },
      refetch,
    });
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => { currentRenderer = renderer = TestRenderer.create(<MapScreen />); });
    expect(renderer.root.findAllByType(require('react-native').Text)
      .some((node) => node.props.children === 'Mapa temporariamente indisponível')).toBe(true);
    expect(renderer.root.findAll((node) => node.props.accessibilityLabel === 'Selecionar pin Pousada Pindobal')).toHaveLength(0);
  });

  it('abre o catálogo preservando routeId, originId e actorId', async () => {
    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      currentRenderer = renderer = TestRenderer.create(<MapScreen />);
    });

    const root = renderer.root;
    const pin = root.find(
      (node) => node.props.accessibilityLabel === 'Selecionar pin Pousada Pindobal'
    );
    await act(async () => pin.props.onPress());

    const catalogButton = root.find(
      (node) => node.props.accessibilityLabel === 'Ver Pousada Pindobal em lugares e serviços'
    );
    expect(catalogButton.type).toBe(TouchableOpacity);

    await act(async () => catalogButton.props.onPress());

    expect(push).toHaveBeenCalledWith(
      '/route/route-pindobal/catalog?originId=origin-porto&actorId=actor-1&viewMode=route'
    );
  });

  it('alterna entre modo rota e modo cidade com acessibilidade e atualiza visualização', async () => {
    (useRouteMapQuery as jest.Mock).mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        route_id: 'route-pindobal',
        origin_id: 'origin-porto',
        geometry: null,
        bounds: { min_lat: -2.7, max_lat: -2.5, min_lng: -55, max_lng: -54.8 },
        city_bounds: { min_lat: -2.8, max_lat: -2.4, min_lng: -55.2, max_lng: -54.5 },
        pins: [
          {
            id: 'pin-1',
            actor_id: 'actor-1',
            name: 'Pousada Pindobal',
            category_slug: 'hospedagem',
            category_label: 'Hospedagem',
            color: '#2563EB',
            icon: 'bed',
            layer: 'route_corridor',
          },
          {
            id: 'pin-2',
            actor_id: 'actor-2',
            name: 'Restaurante Alter',
            category_slug: 'alimentacao',
            category_label: 'Alimentação',
            color: '#D97706',
            icon: 'utensils',
            layer: 'citywide_essential',
          },
        ],
        legend: [
          { category_slug: 'hospedagem', label: 'Hospedagem', color: '#2563EB', icon: 'bed', count: 1, sort_order: 3 },
          { category_slug: 'alimentacao', label: 'Alimentação', color: '#D97706', icon: 'utensils', count: 1, sort_order: 1 },
        ],
      },
      refetch: jest.fn(),
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      currentRenderer = renderer = TestRenderer.create(<MapScreen />);
    });

    const root = renderer.root;

    // Verify tabs accessibility
    const routeTab = root.find(
      (node) => node.props.accessibilityLabel === 'Modo de visualização da rota'
    );
    const cityTab = root.find(
      (node) => node.props.accessibilityLabel === 'Modo de visualização da cidade'
    );

    expect(routeTab.props.accessibilityRole).toBe('button');
    expect(routeTab.props.accessibilityState).toEqual({ selected: true, disabled: false });
    expect(cityTab.props.accessibilityRole).toBe('button');
    expect(cityTab.props.accessibilityState).toEqual({ selected: false, disabled: false });
    expect(root.find((node) => node.props.accessibilityLabel === 'Bounds ativos do mapa').props.children)
      .toBe(JSON.stringify({ min_lat: -2.7, max_lat: -2.5, min_lng: -55, max_lng: -54.8 }));

    // Switch to city mode
    await act(async () => cityTab.props.onPress());

    expect(routeTab.props.accessibilityState).toEqual({ selected: false, disabled: false });
    expect(cityTab.props.accessibilityState).toEqual({ selected: true, disabled: false });
    expect(root.find((node) => node.props.accessibilityLabel === 'Bounds ativos do mapa').props.children)
      .toBe(JSON.stringify({ min_lat: -2.8, max_lat: -2.4, min_lng: -55.2, max_lng: -54.5 }));

    // Return to route button should appear
    const returnToRouteButton = root.find(
      (node) => node.props.accessibilityLabel === 'Voltar para a rota'
    );
    expect(returnToRouteButton).toBeDefined();

    // Click return to route button
    await act(async () => returnToRouteButton.props.onPress());
    expect(routeTab.props.accessibilityState).toEqual({ selected: true, disabled: false });
    expect(cityTab.props.accessibilityState).toEqual({ selected: false, disabled: false });
    expect(root.find((node) => node.props.accessibilityLabel === 'Bounds ativos do mapa').props.children)
      .toBe(JSON.stringify({ min_lat: -2.7, max_lat: -2.5, min_lng: -55, max_lng: -54.8 }));
  });

  it('shows both roads without catalog pins and ignores custom-origin deep links for Vila Socorro', async () => {
    (useRouteDetailQuery as jest.Mock).mockReturnValue({ data: { slug: 'rota-vila-socorro' } });
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      routeId: 'route-vila', originId: 'map-selection-preview', mode: 'select-origin',
    });
    (useRouteMapQuery as jest.Mock).mockReturnValue({
      data: {
        route_id: 'route-vila', geometry: segmentedGeometry, pins: [], legend: [],
        bounds: { min_lat: -2.7, max_lat: -2.5, min_lng: -55, max_lng: -54.8 },
      },
    });
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => { currentRenderer = tree = TestRenderer.create(<MapScreen />); });
    expect(useRouteMapQuery).toHaveBeenCalledWith('route-vila', { origin_id: undefined });
    expect(tree.root.findAllByProps({ accessibilityLabel: 'Clicar no mapa para selecionar coordenada' })).toHaveLength(0);
    expect(tree.root.findByProps({ accessibilityLabel: 'Bounds ativos do mapa' })).toBeDefined();
    expect(tree.root.findAllByType(Text).some((node) => node.props.children === 'Não há pontos disponíveis para esta origem.')).toBe(true);
    const toggle = tree.root.findByProps({ accessibilityLabel: 'Trechos da rota com balsa' });
    await act(async () => toggle.props.onPress());
    expect(JSON.stringify(tree.toJSON())).toContain('Rampa A');
    expect(JSON.stringify(tree.toJSON())).toContain('5,1 km · ~10 min');
  });

  it('disables selection mode and ignores mode=select-origin when dynamicRouting is false (remediation ECO-2311)', async () => {
    const { useAppContext } = require('../../state/useAppContext');
    const { initialAppState } = require('../../state/appReducer');
    (useAppContext as jest.Mock).mockReturnValue({
      state: {
        ...initialAppState,
        featureFlags: { ...initialAppState.featureFlags, dynamicRouting: false },
      },
      dispatch: jest.fn(),
    });

    (useRouter as jest.Mock).mockReturnValue({ push, back: jest.fn() });
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      routeId: 'route-pindobal',
      originId: 'origin-porto',
      mode: 'select-origin',
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      currentRenderer = renderer = TestRenderer.create(<MapScreen />);
    });

    const root = renderer.root;

    // Selection mode header must NOT be displayed
    const selectionHeaders = root.findAllByProps({ accessibilityRole: 'summary' });
    const instructionHeader = selectionHeaders.find((h) =>
      h.props.children?.some?.((c: any) => c?.props?.children?.includes?.('ponto de partida'))
    );
    expect(instructionHeader).toBeUndefined();

    // Map click area for coordinate selection should NOT be rendered
    const mapClickArea = root.findAll(
      (node) => node.props.accessibilityLabel === 'Clicar no mapa para selecionar coordenada'
    );
    expect(mapClickArea).toHaveLength(0);

    // Standard mode tabs should remain visible
    const routeTab = root.find(
      (node) => node.props.accessibilityLabel === 'Modo de visualização da rota'
    );
    expect(routeTab).toBeDefined();
  });

  it('handles origin selection mode: click map, display coordinates, confirm and cancel (ECO-2311)', async () => {
    const { useAppContext } = require('../../state/useAppContext');
    const { initialAppState } = require('../../state/appReducer');
    (useAppContext as jest.Mock).mockReturnValue({
      state: {
        ...initialAppState,
        featureFlags: { ...initialAppState.featureFlags, dynamicRouting: true },
      },
      dispatch: jest.fn(),
    });

    const back = jest.fn();
    const setQueryDataMock = jest.fn();
    const { useQueryClient } = require('@tanstack/react-query');
    (useQueryClient as jest.Mock).mockReturnValue({ setQueryData: setQueryDataMock });

    (useRouter as jest.Mock).mockReturnValue({ push, back });
    (useLocalSearchParams as jest.Mock).mockReturnValue({
      routeId: 'route-pindobal',
      originId: 'origin-porto',
      mode: 'select-origin',
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      currentRenderer = renderer = TestRenderer.create(<MapScreen />);
    });

    const root = renderer.root;

    // In selection mode, header instruction is displayed
    const mapClickArea = root.find(
      (node) => node.props.accessibilityLabel === 'Clicar no mapa para selecionar coordenada'
    );
    expect(mapClickArea).toBeDefined();

    // Actor floating card should NOT open when pin is clicked in selection mode
    const pin = root.find(
      (node) => node.props.accessibilityLabel === 'Selecionar pin Pousada Pindobal'
    );
    await act(async () => pin.props.onPress());
    const floatingCards = root.findAll(
      (node) => node.props.accessibilityRole === 'summary' && node.props.accessibilityLabel?.includes('Detalhes')
    );
    expect(floatingCards.length).toBe(0);

    // Select a coordinate by clicking the map
    await act(async () => mapClickArea.props.onPress());

    // Confirm and Cancel buttons should appear
    const confirmButton = root.find(
      (node) => node.props.accessibilityLabel === 'Confirmar ponto de partida escolhido'
    );
    const cancelButton = root.find(
      (node) => node.props.accessibilityLabel === 'Cancelar seleção de ponto de partida'
    );
    expect(confirmButton).toBeDefined();
    expect(cancelButton).toBeDefined();

    // Confirm selection calls api preview, stores ephemeral preview and triggers router.back
    await act(async () => confirmButton.props.onPress());
    expect(setQueryDataMock).toHaveBeenCalledWith(
      ['routes', 'ephemeral-preview', 'route-pindobal'],
      expect.objectContaining({
        originType: 'map-selection-preview',
        previewData: expect.objectContaining({
          distance_m: 10000,
          duration_s: 600,
        }),
      })
    );
    expect(back).toHaveBeenCalled();
  });

  it('renders ephemeral preview pins, geometry and bounds when expanded from dynamic preview (ECO-2312)', async () => {
    const { useQueryClient } = require('@tanstack/react-query');
    const dynamicPreviewData = {
      distance_m: 12000,
      duration_s: 900,
      provider: 'dynamic_preview',
      geojson: { type: 'LineString', coordinates: [[-54.71, -2.45], [-54.91, -2.55]] },
      bounds: { min_lat: -2.55, max_lat: -2.45, min_lng: -54.91, max_lng: -54.71 },
      city_bounds: { min_lat: -2.8, max_lat: -2.3, min_lng: -55.1, max_lng: -54.5 },
      pins: [
        {
          id: 'pin-dyn-1',
          actor_id: 'actor-dyn-1',
          name: 'Barraca Pindobal Sol',
          category_slug: 'alimentacao',
          category_label: 'Alimentação',
          color: '#D97706',
          icon: 'utensils',
          latitude: -2.50,
          longitude: -54.80,
          layer: 'route_corridor',
        },
      ],
      legend: [
        {
          category_slug: 'alimentacao',
          label: 'Alimentação',
          color: '#D97706',
          icon: 'utensils',
          count: 1,
          sort_order: 1,
        },
      ],
    };

    (useQueryClient as jest.Mock).mockReturnValue({
      getQueryData: jest.fn().mockReturnValue({
        originType: 'my-location-preview',
        previewData: dynamicPreviewData,
      }),
      setQueryData: jest.fn(),
    });

    (useLocalSearchParams as jest.Mock).mockReturnValue({
      routeId: 'route-pindobal',
    });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      currentRenderer = renderer = TestRenderer.create(<MapScreen />);
    });

    const root = renderer.root;
    const boundsText = root.find((node) => node.props.accessibilityLabel === 'Bounds ativos do mapa');
    expect(boundsText).toBeDefined();
    expect(boundsText.props.children).toContain('-2.55');
  });

  it('blocks Google Routes geometry from the expanded OpenStreetMap view', async () => {
    const { useQueryClient } = require('@tanstack/react-query');
    (useQueryClient as jest.Mock).mockReturnValue({
      getQueryData: jest.fn().mockReturnValue({
        originType: 'my-location-preview',
        previewData: {
          distance_m: 12000,
          duration_s: 900,
          provider: 'google_routes',
          geojson: { type: 'LineString', coordinates: [[-54.71, -2.45], [-54.91, -2.55]] },
          bounds: { min_lat: -2.55, max_lat: -2.45, min_lng: -54.91, max_lng: -54.71 },
          pins: [],
          legend: [],
        },
      }),
      setQueryData: jest.fn(),
    });
    (useLocalSearchParams as jest.Mock).mockReturnValue({ routeId: 'route-pindobal' });

    let renderer!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      currentRenderer = renderer = TestRenderer.create(<MapScreen />);
    });

    const root = renderer.root;
    expect(root.findByProps({
      accessibilityLabel: 'Trajeto calculado pelo Google Maps sem exibição sobre o mapa OpenStreetMap',
    })).toBeDefined();
    expect(root.findAllByProps({ accessibilityLabel: 'Bounds ativos do mapa' })).toHaveLength(0);
  });

  describe('User Location Tracking and Containment (ECO-2609)', () => {
    beforeEach(() => {
      (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValue(true);
      (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
        status: Location.PermissionStatus.GRANTED,
        canAskAgain: true,
      });
      (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
        status: Location.PermissionStatus.GRANTED,
        canAskAgain: true,
      });
    });

    it('starts only explicitly and ignores a late recalculation after stopping', async () => {
      (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: { latitude: -2.6, longitude: -54.9, accuracy: 10 } });
      const { apiClient } = require('../../api/client');
      const { useForegroundLocationTracking } = require('../../hooks/useForegroundLocationTracking');
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => { currentRenderer = tree = TestRenderer.create(<MapScreen />); });
      await act(async () => tree.root.findByProps({ accessibilityLabel: 'Mostrar minha localização no mapa' }).props.onPress());
      await act(async () => tree.root.findByProps({ accessibilityLabel: 'Calcular tempo até o destino' }).props.onPress());
      expect(useForegroundLocationTracking.mock.calls.at(-1)[0].enabled).toBe(false);
      await act(async () => tree.root.findByProps({ accessibilityLabel: 'Iniciar acompanhamento' }).props.onPress());
      expect(useForegroundLocationTracking.mock.calls.at(-1)[0].enabled).toBe(true);

      let resolvePreview!: (value: unknown) => void;
      apiClient.previewRoute.mockImplementationOnce(() => new Promise((resolve) => { resolvePreview = resolve; }));
      const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 31000);
      await act(async () => { useForegroundLocationTracking.mock.calls.at(-1)[0].onPosition({ latitude: -2.61, longitude: -54.91, accuracy: 10 }); await Promise.resolve(); });
      expect(apiClient.previewRoute).toHaveBeenCalledTimes(2);
      const signal: AbortSignal = apiClient.previewRoute.mock.calls.at(-1)[2].signal;
      await act(async () => tree.root.findByProps({ accessibilityLabel: 'Parar acompanhamento' }).props.onPress());
      expect(signal.aborted).toBe(true);
      await act(async () => { resolvePreview({ data: { provider: 'google_routes', distance_m: 200, duration_s: 20 } }); await Promise.resolve(); });
      expect(tree.root.findAllByProps({ accessibilityLabel: 'Trajeto calculado pelo Google Maps sem exibição sobre o mapa OpenStreetMap' })).toHaveLength(0);
      expect(tree.root.findAllByProps({ accessibilityLabel: 'Localização do usuário renderizada no mapa' })).toHaveLength(0);
      now.mockRestore();
    });

    it('stops and discards position and estimate immediately on consent revocation', async () => {
      (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({ coords: { latitude: -2.6, longitude: -54.9, accuracy: 10 } });
      const consent = require('../../auth/locationConsent');
      const { useForegroundLocationTracking } = require('../../hooks/useForegroundLocationTracking');
      let tree!: TestRenderer.ReactTestRenderer;
      await act(async () => { currentRenderer = tree = TestRenderer.create(<MapScreen />); });
      await act(async () => tree.root.findByProps({ accessibilityLabel: 'Mostrar minha localização no mapa' }).props.onPress());
      await act(async () => tree.root.findByProps({ accessibilityLabel: 'Calcular tempo até o destino' }).props.onPress());
      await act(async () => tree.root.findByProps({ accessibilityLabel: 'Iniciar acompanhamento' }).props.onPress());
      expect(useForegroundLocationTracking.mock.calls.at(-1)[0].enabled).toBe(true);
      const { apiClient } = require('../../api/client');
      apiClient.previewRoute.mockRejectedValueOnce(new Error('offline'));
      const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 31000);
      await act(async () => { useForegroundLocationTracking.mock.calls.at(-1)[0].onPosition({ latitude: -2.61, longitude: -54.91, accuracy: 10 }); await Promise.resolve(); });
      expect(tree.root.findAllByType(Text).some((node) => node.props.children === 'O último valor exibido não está atualizado.')).toBe(true);
      now.mockRestore();
      await act(async () => consent.subscribeLocationConsentRevocation.mock.calls.at(-1)[0]());
      expect(useForegroundLocationTracking.mock.calls.at(-1)[0].enabled).toBe(false);
      expect(tree.root.findAllByProps({ accessibilityLabel: 'Localização do usuário renderizada no mapa' })).toHaveLength(0);
      expect(tree.root.findAllByProps({ accessibilityLabel: 'Trajeto calculado pelo Google Maps sem exibição sobre o mapa OpenStreetMap' })).toHaveLength(0);
      expect(tree.root.findByProps({ accessibilityRole: 'alert' })).toBeDefined();
    });

    it('shows user location on map when user is within route bounds and consent is valid', async () => {
      (hasValidLocationConsent as jest.Mock).mockResolvedValue(true);
      (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
        coords: { latitude: -2.6, longitude: -54.9, accuracy: 10 },
      });
      const announceSpy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

      let renderer!: TestRenderer.ReactTestRenderer;
      await act(async () => {
        currentRenderer = renderer = TestRenderer.create(<MapScreen />);
      });

      const root = renderer.root;
      const locateBtn = root.find(
        (node) => node.props.accessibilityLabel === 'Mostrar minha localização no mapa'
      );
      expect(locateBtn).toBeDefined();

      await act(async () => locateBtn.props.onPress());

      expect(Location.getCurrentPositionAsync).toHaveBeenCalled();
      const userLocNode = root.find(
        (node) => node.props.accessibilityLabel === 'Localização do usuário renderizada no mapa'
      );
      expect(userLocNode).toBeDefined();
      expect(userLocNode.props.children).toContain('-2.6');
      expect(announceSpy).toHaveBeenCalledWith('Sua localização foi exibida no mapa da rota.');
      const calculate = root.findByProps({ accessibilityLabel: 'Calcular tempo até o destino' });
      await act(async () => calculate.props.onPress());
      expect(root.findByProps({ accessibilityLabel: 'Trajeto calculado pelo Google Maps sem exibição sobre o mapa OpenStreetMap' })).toBeDefined();
      await act(async () => root.findByProps({ accessibilityLabel: 'Voltar ao mapa' }).props.onPress());
      const { apiClient } = require('../../api/client');
      apiClient.previewRoute.mockRejectedValueOnce(new Error('offline'));
      await act(async () => root.findByProps({ accessibilityLabel: 'Calcular tempo até o destino' }).props.onPress());
      expect(root.findByProps({ accessibilityRole: 'alert' }).props.children).toContain('Não foi possível calcular');
    });

    it('warns without altering route or bounds when user location is outside route bounds', async () => {
      (hasValidLocationConsent as jest.Mock).mockResolvedValue(true);
      (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
        coords: { latitude: -15.78, longitude: -47.93, accuracy: 10 }, // Brasilia (outside Santarém bounds)
      });
      const announceSpy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

      let renderer!: TestRenderer.ReactTestRenderer;
      await act(async () => {
        currentRenderer = renderer = TestRenderer.create(<MapScreen />);
      });

      const root = renderer.root;
      const locateBtn = root.find(
        (node) => node.props.accessibilityLabel === 'Mostrar minha localização no mapa'
      );

      await act(async () => locateBtn.props.onPress());

      expect(Location.getCurrentPositionAsync).toHaveBeenCalled();
      // Rendered user location visual marker is present
      const userLocNode = root.find(
        (node) => node.props.accessibilityLabel === 'Localização do usuário renderizada no mapa'
      );
      expect(userLocNode).toBeDefined();
      // Bounds remain intact
      const boundsText = root.find((node) => node.props.accessibilityLabel === 'Bounds ativos do mapa');
      expect(boundsText.props.children).toContain('-2.7');
      // Visible feedback and announcement preserve route bounds and origin
      const feedback = root.findByProps({ accessibilityRole: 'alert' });
      expect(feedback.findAllByType(Text).map((node) => node.props.children).join(' ')).toContain('fora da região desta rota');
      expect(announceSpy).toHaveBeenCalledWith(
        'Sua localização atual está fora da região desta rota. A posição foi marcada sem alterar o trajeto ou a origem oficial.'
      );
    });

    it('requests consent before obtaining location if consent is missing', async () => {
      (hasValidLocationConsent as jest.Mock).mockResolvedValue(false);
      (saveLocationConsent as jest.Mock).mockResolvedValue(true);
      (Location.getCurrentPositionAsync as jest.Mock).mockResolvedValue({
        coords: { latitude: -2.6, longitude: -54.9, accuracy: 10 },
      });

      let renderer!: TestRenderer.ReactTestRenderer;
      await act(async () => {
        currentRenderer = renderer = TestRenderer.create(<MapScreen />);
      });

      const root = renderer.root;
      const locateBtn = root.find(
        (node) => node.props.accessibilityLabel === 'Mostrar minha localização no mapa'
      );

      await act(async () => locateBtn.props.onPress());

      // Consent modal should be visible
      const consentModal = root.find(
        (node) => node.props.accessibilityLabel === 'Consentimento para Localizacao Dinamica e Rotas'
      );
      expect(consentModal).toBeDefined();
      expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();

      // Check both required checkboxes
      const adultCheckbox = root.find(
        (node) => node.props.accessibilityLabel === 'Declaro que tenho 18 anos ou mais.'
      );
      const lgpdCheckbox = root.find(
        (node) => node.props.accessibilityLabel === 'Concordo com o uso da minha localização para calcular o trajeto e atualizar minha posição quando eu iniciar o acompanhamento.'
      );
      await act(async () => adultCheckbox.props.onPress());
      await act(async () => lgpdCheckbox.props.onPress());

      // Accepting consent proceeds with location request
      const acceptBtn = root.find(
        (node) => node.props.accessibilityLabel === 'Concordar e continuar'
      );
      await act(async () => acceptBtn.props.onPress());

      expect(Location.getCurrentPositionAsync).toHaveBeenCalled();
    });

    it('handles location error gracefully keeping route and origin intact', async () => {
      (hasValidLocationConsent as jest.Mock).mockResolvedValue(true);
      (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
        status: Location.PermissionStatus.DENIED,
        canAskAgain: false,
      });
      (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValue({
        status: Location.PermissionStatus.DENIED,
        canAskAgain: false,
      });

      let renderer!: TestRenderer.ReactTestRenderer;
      await act(async () => {
        currentRenderer = renderer = TestRenderer.create(<MapScreen />);
      });

      const root = renderer.root;
      const locateBtn = root.find(
        (node) => node.props.accessibilityLabel === 'Mostrar minha localização no mapa'
      );

      await act(async () => locateBtn.props.onPress());

      const feedback = root.findByProps({ accessibilityRole: 'alert' });
      expect(feedback.findAllByType(Text).map((node) => node.props.children).join(' ')).toContain('A rota e a origem permanecem inalteradas');
      // No user location rendered
      expect(root.findAllByProps({ accessibilityLabel: 'Localização do usuário renderizada no mapa' })).toHaveLength(0);
      // Route bounds still present
      expect(root.findAllByProps({ accessibilityLabel: 'Bounds ativos do mapa' })).toHaveLength(2);
    });
  });
});

import React from 'react';
import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { ApiClientError } from '../../api/client';
import { type AdminTelemetry, useAdminTelemetry } from '../../hooks/useAdminTelemetry';
import { TelemetryDashboard } from './TelemetryDashboard';

jest.mock('../../hooks/useAdminTelemetry', () => ({ useAdminTelemetry: jest.fn() }));

const mockUseAdminTelemetry = jest.mocked(useAdminTelemetry);
const refetch = jest.fn();
const data: AdminTelemetry = {
  days: 7,
  generated_at: '2026-12-03T18:00:00Z',
  health: {
    database_ready: true,
    latest_at: '2026-12-03T17:55:00Z',
    requests: 42,
    server_errors: 2,
    rate_limited: 1,
    p95_ms: 180,
    daily: [{ date: '2026-12-03', requests: 42, server_errors: 2, rate_limited: 1, p95_ms: 180 }],
    operations: [{ operation: 'catalog', requests: 42, server_errors: 2, rate_limited: 1, p95_ms: 180 }],
  },
  usage: {
    latest_at: '2026-12-03T17:54:00Z',
    daily: [{ date: '2026-12-03', platform: 'web', event_type: 'route_detail_opened', count: 6 }],
    routes: [{ route_id: '3cd76629-89a4-4e38-b339-3d0dbdedb99d', route_name: 'Rota Pindobal', platform: 'web', detail_opened: 6, map_loaded: 0 }],
    contacts: [],
  },
};

function mockQuery(overrides: Partial<ReturnType<typeof useAdminTelemetry>> = {}) {
  mockUseAdminTelemetry.mockReturnValue({ data, refetch, ...overrides } as ReturnType<typeof useAdminTelemetry>);
}

function renderDashboard() {
  let tree!: renderer.ReactTestRenderer;
  act(() => { tree = renderer.create(<TelemetryDashboard />); });
  return tree;
}

function findAction(tree: renderer.ReactTestRenderer, label: string) {
  let node = tree.root.findAllByType(Text)
    .find((candidate) => ([] as string[]).concat(candidate.props.children).join('') === label);
  while (node) {
    if (typeof node.props.onPress === 'function') return node.props.onPress;
    node = node.parent ?? undefined;
  }
  throw new Error(`Ação não encontrada: ${label}`);
}

function content(tree: renderer.ReactTestRenderer) {
  return tree.root.findAllByType(Text).map((node) => node.props.children).flat().join(' ');
}

describe('painel de telemetria', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery();
  });

  test('aplica período e plataforma e oferece dados por rota em tabela', () => {
    const tree = renderDashboard();
    expect(mockUseAdminTelemetry).toHaveBeenLastCalledWith(7, 'all');
    expect(content(tree)).toContain('Banco e PostGIS prontos');
    expect(content(tree)).not.toContain('Rota Pindobal');
    act(() => findAction(tree, 'Ver dados por rota')());
    expect(tree.root.findAllByProps({ role: 'table', 'aria-label': 'dados por rota' })).not.toHaveLength(0);
    expect(content(tree)).toContain('Rota Pindobal');
    act(() => findAction(tree, '30 dias')());
    act(() => findAction(tree, 'Android')());
    expect(mockUseAdminTelemetry).toHaveBeenLastCalledWith(30, 'android');
  });

  test('distingue carregamento, uso sem eventos e erro recuperável', () => {
    mockQuery({ data: undefined, isPending: true });
    const pending = renderDashboard();
    expect(content(pending)).toContain('Carregando telemetria…');

    mockQuery({ data: { ...data, usage: { latest_at: null, daily: [], routes: [], contacts: [] } } });
    const empty = renderDashboard();
    expect(content(empty)).toContain('Nenhum evento registrado neste período e plataforma.');

    mockQuery({ data: undefined, isError: true, error: new ApiClientError('Network error', 0) });
    const failed = renderDashboard();
    expect(content(failed)).toContain('Não foi possível carregar a telemetria');
    act(() => findAction(failed, 'Tentar novamente')());
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  test('oculta dados anteriores após perda da autorização', () => {
    mockQuery({ isError: true, error: new ApiClientError('Forbidden', 403) });
    const tree = renderDashboard();
    expect(content(tree)).toContain('Acesso à telemetria negado');
    expect(content(tree)).not.toContain('Saúde da API');
    expect(content(tree)).not.toContain('Uso do aplicativo');
  });
});

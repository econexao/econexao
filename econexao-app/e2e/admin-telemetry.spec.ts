import { expect, test } from '@playwright/test';

import type { components } from '../src/api/generated/openapi';

test.use({ launchOptions: { executablePath: process.env.ECONEXAO_BROWSER_EXECUTABLE } });

const adminId = '7b08d453-4f7f-4f39-950b-131307d735ee';

test('consulta telemetria, filtra uso e remove os dados se a autorização for revogada', async ({ page, isMobile }) => {
  let revoked = false;
  await page.addInitScript((id) => {
    localStorage.setItem('econexao-auth-fixture.supabase.co', JSON.stringify({
      access_token: 'fixture-admin-token',
      refresh_token: 'fixture-refresh-token',
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      expires_in: 3600,
      token_type: 'bearer',
      user: { id, aud: 'authenticated', role: 'authenticated', is_anonymous: false },
    }));
  }, adminId);

  await page.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:8082') {
      await route.abort();
      return;
    }
    if (url.pathname === '/api/v1/admin/context') {
      await route.fulfill({ json: { data: { access: { user_id: adminId, scopes: [
        { scope_type: 'global', scope_id: null, roles: ['admin'], capabilities: ['telemetry.read'] },
      ] } } } });
      return;
    }
    if (url.pathname === '/api/v1/admin/telemetry') {
      expect(request.headers().authorization).toBe('Bearer fixture-admin-token');
      if (revoked) {
        await route.fulfill({ status: 403, json: { detail: 'Acesso restrito.' } });
        return;
      }
      const days = url.searchParams.get('days') === '30' ? 30 : 7;
      const android = url.searchParams.get('platform') === 'android';
      const sample = { requests: 42, server_errors: 2, rate_limited: 1, p95_ms: 180 };
      const json: components['schemas']['TelemetryDashboardEnvelope'] = { data: {
        days,
        generated_at: '2026-12-03T18:00:00Z',
        health: {
          ...sample,
          database_ready: true,
          latest_at: '2026-12-03T17:55:00Z',
          daily: [{ date: '2026-12-03', ...sample }],
          operations: [{ operation: 'GET /api/v1/routes', ...sample }],
        },
        usage: {
          latest_at: android ? null : '2026-12-03T17:54:00Z',
          daily: android ? [] : [{ date: '2026-12-03', platform: 'web', event_type: 'route_detail_opened', count: 6 }],
          routes: android ? [] : [{ route_id: '3cd76629-89a4-4e38-b339-3d0dbdedb99d', route_name: 'Rota Pindobal', platform: 'web', detail_opened: 6, map_loaded: 0 }],
          contacts: [],
        },
      } };
      await route.fulfill({ json });
      return;
    }
    if (url.pathname.startsWith('/api/v1/')) {
      await route.fulfill({ json: { data: [], meta: { total: 0, limit: 10, offset: 0 } } });
      return;
    }
    await route.continue();
  });

  await page.goto('/admin');
  const tab = page.getByRole('tab', { name: 'Telemetria' });
  if (isMobile) {
    await tab.tap();
  } else {
    await tab.press('Enter');
  }
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Telemetria do app' })).toBeVisible();
  await expect(page.getByText('Banco e PostGIS prontos')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Encerrar sessão editorial' })).toBeInViewport({ ratio: 1 });

  await page.getByRole('button', { name: 'Ver dados por rota' }).click();
  const table = page.getByRole('table', { name: 'dados por rota' });
  await expect(table.getByRole('cell').filter({ hasText: 'Rota Pindobal' })).toBeVisible();

  const rangeRequest = page.waitForRequest('**/api/v1/admin/telemetry?days=30&platform=all');
  await page.getByRole('button', { name: 'Período, 30 dias' }).click();
  await rangeRequest;
  const platformRequest = page.waitForRequest('**/api/v1/admin/telemetry?days=30&platform=android');
  await page.getByRole('button', { name: 'Plataforma de uso, Android' }).click();
  await platformRequest;
  await expect(page.getByText('Nenhum evento registrado neste período e plataforma.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Saúde da API' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );

  revoked = true;
  await page.getByRole('button', { name: 'Atualizar painel' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Acesso à telemetria negado' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Saúde da API' })).toHaveCount(0);
});

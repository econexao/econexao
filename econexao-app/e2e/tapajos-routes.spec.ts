import { expect, test } from '@playwright/test';
import { segmentedGeometry } from '../src/components/map/segmentedRoute.fixture';

const regions = [{ id: 'tapajos', slug: 'santarem-belterra', name: 'Tapajós', state_code: 'PA', is_active: true }];
const origins = [{ id: segmentedGeometry.route_origin_id, name: 'Rodoviária de Santarém', code: 'rodoviaria' }];
const routes = [
  { slug: 'rota-ponta-de-pedras', title: 'Ponta de Pedras' },
  { slug: 'rota-aramanai', title: 'Praia do Aramanaí' },
  { slug: 'rota-vila-socorro', title: 'Vila Socorro' },
].map((route, index) => ({
  ...route, id: `ed262300-0000-4000-8000-00000000000${index}`,
  region_id: regions[0].id, state_code: 'PA', city: index === 1 ? 'Belterra' : 'Santarém',
  status: 'active', is_verified: false, is_favorite: false, origins, gallery: [],
  summary: route.title, description: route.title, cover_image_url: null, cover_media: null,
}));

test('Tapajós troca prévias por cards ativos e separa as estradas da balsa', async ({ page, baseURL }, info) => {
  const errors: string[] = [];
  let published = false;
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', async (request) => {
    const url = new URL(request.request().url());
    const path = url.pathname;
    const reply = (data: unknown) => request.fulfill({ json: { data } });
    if (path.startsWith('/auth/v1/')) {
      return request.fulfill({ json: {
        access_token: 'fixture', refresh_token: 'fixture', expires_in: 3600, token_type: 'bearer',
        user: { id: 'fixture', is_anonymous: true, aud: 'authenticated', app_metadata: {}, user_metadata: {} },
      } });
    }
    if (url.hostname.endsWith('.tile.openstreetmap.org')) {
      return request.fulfill({ contentType: 'image/svg+xml', body:
        '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#eef2e5"/></svg>' });
    }
    if (path.startsWith('/api/v1/')) {
      if (path.endsWith('/bootstrap')) return reply({ regions, feature_flags: { dynamic_routing: true } });
      if (path.endsWith('/regions')) return reply(regions);
      if (path.endsWith('/routes')) {
        const data = !published || url.searchParams.get('saved') === 'true' ? [] : routes;
        return request.fulfill({ json: { data, meta: { page: 1, total_pages: 1, total: data.length, limit: 10 } } });
      }
      const route = routes.find((item) => path.endsWith('/' + item.id) || path.endsWith('/' + item.slug));
      if (route) return reply(route);
      if (path.endsWith('/map')) return reply({
        route_id: routes[2].id, selected_origin_id: origins[0].id, geometry: segmentedGeometry,
        pins: [], legend: [], bounds: { min_lat: -2.65, max_lat: -2.59, min_lng: -55, max_lng: -54.88 },
      });
      if (path.includes('/preview')) errors.push('Unexpected dynamic preview');
      return reply([]);
    }
    if (url.origin === baseURL) return request.continue();
    errors.push('Blocked remote request to ' + url.hostname);
    return request.abort();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const route of routes) {
    await expect(page.locator(`[aria-label^="Rota ${route.title},"][aria-label*="Em breve"]`)).toHaveCount(1);
  }
  published = true;
  await page.reload();
  const checkCards = async () => {
    for (const route of routes) {
      await expect(page.getByRole('button', { name: 'Rota ' + route.title, exact: true })).toHaveCount(1);
      await expect(page.locator(`[aria-label^="Rota ${route.title},"][aria-label*="Em breve"]`)).toHaveCount(0);
    }
  };
  await checkCards();
  await page.getByRole('button', { name: 'Descobrir rotas' }).click();
  await expect(page.getByRole('button', { name: 'Descobrir rotas' })).toHaveCount(0);
  await checkCards();
  await page.screenshot({ path: info.outputPath('cards.png') });
  await page.getByRole('button', { name: 'Rota Vila Socorro', exact: true }).click();
  await expect(page).toHaveURL(/\/rota\/vila-socorro$/);
  await expect(page.getByText(/5,1 km · ~10 min/).first()).toBeVisible();
  await expect(page.locator('.econexao-ferry-ramp')).toHaveCount(2);
  await page.getByRole('button', { name: 'Ver trajeto no mapa' }).click();
  await expect(page).toHaveURL(/\/rota\/vila-socorro\/map\?originId=/);
  await page.goto('/rota/vila-socorro/map?mode=select-origin&originId=map-selection-preview');
  await expect(page.getByText('Toque no mapa para posicionar seu ponto de partida.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Trechos da rota com balsa' }).click();
  await expect(page.getByText(/5,1 km · ~10 min/).first()).toBeVisible();
  await expect(page.locator('.econexao-ferry-ramp')).toHaveCount(2);
  await expect(page.locator('.leaflet-overlay-pane path')).toHaveCount(2);
  const empty = page.getByText('Não há pontos disponíveis para esta origem.');
  await expect(empty).toBeVisible();
  const message = await empty.boundingBox();
  const locate = await page.getByRole('button', { name: 'Mostrar minha localização no mapa' }).boundingBox();
  expect(message!.y + message!.height).toBeLessThanOrEqual(locate!.y);
  await expect(page.locator('.leaflet-container')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('balsa.png') });
  expect(errors).toEqual([]);
});

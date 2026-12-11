import {
  PREVIEW_ROUTES,
  isPreviewRoute,
  getRouteAvailability,
  isRouteAvailable,
  mergeRoutesWithPreviews,
} from './previewRoutes';
import type { RouteSummary } from '../api/types';

describe('previewRoutes', () => {
  it('contains the 4 requested routes in the expected order', () => {
    expect(PREVIEW_ROUTES).toHaveLength(4);
    expect(PREVIEW_ROUTES[0].title).toBe('Praia do Amor (Alter do Chão)');
    expect(PREVIEW_ROUTES[0].city).toBe('Santarém');
    expect(PREVIEW_ROUTES[1].title).toBe('Ponta de Pedras');
    expect(PREVIEW_ROUTES[1].city).toBe('Santarém');
    expect(PREVIEW_ROUTES[2].title).toBe('Vila Socorro');
    expect(PREVIEW_ROUTES[2].city).toBe('Santarém');
    expect(PREVIEW_ROUTES[3].title).toBe('Praia do Aramanaí');
    expect(PREVIEW_ROUTES[3].city).toBe('Belterra');
  });

  it('correctly identifies preview routes and availability status', () => {
    expect(isPreviewRoute({ id: 'preview-route-alter-do-chao' })).toBe(true);
    expect(isPreviewRoute({ slug: 'rota-ponta-de-pedras' })).toBe(true);
    expect(isPreviewRoute({ slug: 'rota-pindobal' })).toBe(false);

    expect(getRouteAvailability({ id: 'preview-route-alter-do-chao', status: 'active' })).toBe('upcoming');
    expect(getRouteAvailability({ id: 'real-route-1', status: 'active' })).toBe('available');
    expect(getRouteAvailability({ id: 'real-route-2', status: 'maintenance' })).toBe('temporarily_unavailable');
    expect(getRouteAvailability({ id: 'real-route-3', status: 'inactive' })).toBe('temporarily_unavailable');

    expect(isRouteAvailable({ id: 'preview-route-alter-do-chao' })).toBe(false);
    expect(isRouteAvailable({ id: 'real-route-1', status: 'active' })).toBe(true);
    expect(isRouteAvailable({ id: 'real-route-2', status: 'inactive' })).toBe(false);
  });

  it('merges active Pindobal at #1 and the 4 previews at #2 through #5', () => {
    const apiPindobal: RouteSummary = {
      id: 'd437d9db-e5be-465b-9f8a-07ce64229305',
      slug: 'rota-pindobal',
      title: 'Pindobal',
      city: 'Belterra',
      state_code: 'PA',
      status: 'active',
      is_verified: true,
      best_season: null,
      cover_image_url: null,
      cover_media: null,
      is_favorite: false,
    };

    const merged = mergeRoutesWithPreviews([apiPindobal]);
    expect(merged).toHaveLength(5);
    expect(merged[0].slug).toBe('rota-pindobal');
    expect(merged[1].slug).toBe('rota-alter-do-chao');
    expect(merged[2].slug).toBe('rota-ponta-de-pedras');
    expect(merged[3].slug).toBe('rota-vila-socorro');
    expect(merged[4].slug).toBe('rota-aramanai');
  });

  it.each(PREVIEW_ROUTES)('shows exactly one usable card or its preview for $slug', (preview) => {
    const active = { ...preview, id: '797de3a7-06dc-4c23-abc5-678f62a2a2c1', is_favorite: true };
    const inactive = { ...active, status: 'inactive' };
    const cards = (routes: RouteSummary[]) =>
      mergeRoutesWithPreviews(routes).filter((route) => route.slug === preview.slug);

    expect(cards([])).toEqual([preview]);
    expect(cards([inactive, preview, { ...active, id: ' ' }])).toEqual([preview]);
    expect(cards([inactive, active, active, { ...active, id: 'other' }])).toEqual([active]);
    expect(getRouteAvailability(active)).toBe('available');
    expect(getRouteAvailability(preview)).toBe('upcoming');
    expect(isRouteAvailable({ id: active.id, slug: active.slug })).toBe(false);
  });

  it('replaces the Praia do Amor preview with one available API route', () => {
    const preview = PREVIEW_ROUTES[0];
    const canonical = { ...preview, id: '797de3a7-06dc-4c23-abc5-678f62a2a2c1' };
    const alias = { ...canonical, id: '5a101516-bd8f-4a74-bd57-d8173fe38f5b', slug: 'rota-praia-do-amor' };
    const unavailable = { ...canonical, status: 'inactive' };
    const praia = (routes: RouteSummary[]) =>
      mergeRoutesWithPreviews(routes).filter((route) => route.title === preview.title);

    expect(praia([alias])).toEqual([alias]);
    expect(praia([alias, canonical])).toEqual([canonical]);
    expect(praia([canonical, alias])).toEqual([canonical]);
    expect(praia([unavailable, alias])).toEqual([alias]);
    expect(praia([unavailable])).toEqual([preview]);
    expect(isRouteAvailable(canonical)).toBe(true);
    expect(isRouteAvailable(alias)).toBe(true);
  });

  it('isolates Altamira routes when isAltamiraRegion is true or only Altamira routes exist', () => {
    const apiPedral: RouteSummary = {
      id: 'a17a314a-0000-4000-8000-000000000002',
      slug: 'rota-pedral',
      title: 'Rota do Pedral',
      city: 'Altamira',
      state_code: 'PA',
      status: 'active',
      is_verified: false,
      best_season: null,
      cover_image_url: null,
      cover_media: null,
      is_favorite: false,
    };

    const merged = mergeRoutesWithPreviews([apiPedral], { isAltamiraRegion: true });
    expect(mergeRoutesWithPreviews([apiPedral])).toEqual([apiPedral]);
    expect(merged).toHaveLength(1);
    expect(merged[0].slug).toBe('rota-pedral');
  });

  it('positions all available active API routes before preview routes when viewing Todas as regiões', () => {
    const apiPindobal: RouteSummary = {
      id: 'd437d9db-e5be-465b-9f8a-07ce64229305',
      slug: 'rota-pindobal',
      title: 'Pindobal',
      city: 'Belterra',
      state_code: 'PA',
      status: 'active',
      is_verified: true,
      best_season: null,
      cover_image_url: null,
      cover_media: null,
      is_favorite: false,
    };
    const apiPedral: RouteSummary = {
      id: 'a17a314a-0000-4000-8000-000000000002',
      slug: 'rota-pedral',
      title: 'Rota do Pedral',
      city: 'Altamira',
      state_code: 'PA',
      status: 'active',
      is_verified: false,
      best_season: null,
      cover_image_url: null,
      cover_media: null,
      is_favorite: false,
    };

    // Both active API routes (Pindobal and Pedral) must come BEFORE preview routes
    const merged = mergeRoutesWithPreviews([apiPindobal, apiPedral]);
    expect(merged).toHaveLength(6);
    expect(merged[0].slug).toBe('rota-pindobal');
    expect(merged[1].slug).toBe('rota-pedral');
    expect(merged[2].slug).toBe('rota-alter-do-chao');
    expect(merged[3].slug).toBe('rota-ponta-de-pedras');
    expect(merged[4].slug).toBe('rota-vila-socorro');
    expect(merged[5].slug).toBe('rota-aramanai');
  });

  it('sorts active routes by gallery photo count and puts preview routes strictly at the end', () => {
    const apiPindobal: RouteSummary = {
      id: 'd437d9db-e5be-465b-9f8a-07ce64229305',
      slug: 'rota-pindobal',
      title: 'Pindobal',
      city: 'Belterra',
      state_code: 'PA',
      status: 'active',
      is_verified: true,
      best_season: null,
      cover_image_url: null,
      cover_media: null,
      is_favorite: false,
    };
    const apiRaizes: RouteSummary = {
      id: 'a17a314a-0000-4000-8000-000000000006',
      slug: 'rota-raizes-do-xingu',
      title: 'Sítio Raízes do Xingu',
      city: 'Brasil Novo',
      state_code: 'PA',
      status: 'active',
      is_verified: true,
      best_season: null,
      cover_image_url: null,
      cover_media: null,
      is_favorite: false,
    };
    const apiPedral: RouteSummary = {
      id: 'a17a314a-0000-4000-8000-000000000002',
      slug: 'rota-pedral',
      title: 'Balneário Luiz do Pedral',
      city: 'Altamira',
      state_code: 'PA',
      status: 'active',
      is_verified: false,
      best_season: null,
      cover_image_url: null,
      cover_media: null,
      is_favorite: false,
    };

    const merged = mergeRoutesWithPreviews([apiPindobal, apiPedral, apiRaizes]);
    // All three active routes have four photos, so API order breaks the tie.
    // Then Previews (Em breve) at the tail
    expect(merged).toHaveLength(7);
    expect(merged[0].slug).toBe('rota-pindobal');
    expect(merged[1].slug).toBe('rota-pedral');
    expect(merged[2].slug).toBe('rota-raizes-do-xingu');
    expect(merged[3].slug).toBe('rota-alter-do-chao');
    expect(merged[4].slug).toBe('rota-ponta-de-pedras');
    expect(merged[5].slug).toBe('rota-vila-socorro');
    expect(merged[6].slug).toBe('rota-aramanai');
  });

  it('orders routes by gallery count when in Altamira region', () => {
    const apiPedral: RouteSummary = {
      id: 'a17a314a-0000-4000-8000-000000000002',
      slug: 'rota-pedral',
      title: 'Balneário Luiz do Pedral',
      city: 'Altamira',
      state_code: 'PA',
      status: 'active',
      is_verified: false,
      best_season: null,
      cover_image_url: null,
      cover_media: null,
      is_favorite: false,
    };
    const apiRaizes: RouteSummary = {
      id: 'a17a314a-0000-4000-8000-000000000006',
      slug: 'rota-raizes-do-xingu',
      title: 'Sítio Raízes do Xingu',
      city: 'Brasil Novo',
      state_code: 'PA',
      status: 'active',
      is_verified: true,
      best_season: null,
      cover_image_url: null,
      cover_media: null,
      is_favorite: false,
    };

    const apiAmbe = { ...apiPedral, id: 'route-ambe', slug: 'rota-ambe', title: 'Ambé Floresta Park' };
    const merged = mergeRoutesWithPreviews([apiAmbe, apiPedral, apiRaizes], { isAltamiraRegion: true });
    expect(merged.map(route => route.slug)).toEqual(['rota-pedral', 'rota-raizes-do-xingu', 'rota-ambe']);
  });
});

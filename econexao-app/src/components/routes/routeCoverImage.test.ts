import {
  getAmbeCoverImage,
  getMassanoriCoverImage,
  getPedralCoverImage,
  getPindobalCoverImage,
  getQuedaDaguaCoverImage,
  getRaizesXinguCoverImage,
  getRouteCoverImage,
  getRouteDisplayName,
  getRouteCity,
  getRegionDisplayName,
  getRouteDescription,
  getGalleryLicenseUrl,
  getRouteGalleryImages,
  getRoutePhotoCount,
  isAmbeRoute,
  isPedralRoute,
  isQuedaDaguaRoute,
  isRaizesXinguRoute,
} from './routeCoverImage';
import routeGalleryBundles from './routeGalleryBundles.json';

describe('getRouteDisplayName', () => {
  it('standardizes Rota do Pedral to Balneário Luiz do Pedral', () => {
    expect(getRouteDisplayName({ slug: 'rota-pedral', title: 'Rota do Pedral' })).toBe('Balneário Luiz do Pedral');
    expect(getRouteDisplayName({ id: 'a17a314a-0000-4000-8000-000000000002', title: 'Rota do Pedral (Altamira)' })).toBe('Balneário Luiz do Pedral');
    expect(getRouteDisplayName({ title: 'Rota do Pedral' })).toBe('Balneário Luiz do Pedral');
  });

  it('standardizes Ambé routes to Ambé Floresta Park', () => {
    expect(getRouteDisplayName({ slug: 'rota-ambe', title: 'Rota Ambé' })).toBe('Ambé Floresta Park');
    expect(getRouteDisplayName({ id: 'a17a314a-0000-4000-8000-000000000004', title: 'Ambé Floresta Park' })).toBe('Ambé Floresta Park');
  });

  it('standardizes Queda D\'água routes to Balneário e Pousada Queda D\'água', () => {
    expect(getRouteDisplayName({ slug: 'rota-queda-dagua', title: 'Rota Queda D\'água' })).toBe('Balneário e Pousada Queda D\'água');
    expect(getRouteDisplayName({ id: 'a17a314a-0000-4000-8000-000000000005', title: 'Balneário e Pousada Queda D\'água' })).toBe('Balneário e Pousada Queda D\'água');
  });

  it('standardizes Raízes do Xingu routes to Sítio Raízes do Xingu', () => {
    expect(getRouteDisplayName({ slug: 'rota-raizes-do-xingu', title: 'Rota Raízes do Xingu' })).toBe('Sítio Raízes do Xingu');
    expect(getRouteDisplayName({ id: 'a17a314a-0000-4000-8000-000000000006', title: 'Sítio Raízes do Xingu' })).toBe('Sítio Raízes do Xingu');
  });

  it('preserves other route titles as-is', () => {
    expect(getRouteDisplayName({ slug: 'rota-pindobal', title: 'Pindobal' })).toBe('Pindobal');
    expect(getRouteDisplayName({ slug: 'rota-massanori', title: 'Rota Praia do Massanori' })).toBe('Praia do Massanori');
    expect(getRouteDisplayName({ slug: 'rota-alter-do-chao', title: 'Praia do Amor (Alter do Chão)' })).toBe('Praia do Amor (Alter do Chão)');
    expect(getRouteDisplayName(null)).toBe('');
  });
});


describe('getRouteCoverImage', () => {
  it('uses the bundled pindobal1 image for the Pindobal route', () => {
    expect(getRouteCoverImage({ slug: 'rota-pindobal', cover_image_url: 'https://example.test/old.jpg' })).toBeDefined();
    expect(getRouteCoverImage({ id: 'route-pindobal' })).toBeDefined();
  });

  it('uses the bundled pedral hero image for Rota do Pedral', () => {
    expect(isPedralRoute({ slug: 'rota-pedral' })).toBe(true);
    expect(isPedralRoute({ id: 'a17a314a-0000-4000-8000-000000000002' })).toBe(true);
    expect(getRouteCoverImage({ slug: 'rota-pedral' })).toBeDefined();
    expect(getPedralCoverImage({ slug: 'rota-pedral' })).toBeDefined();
    expect(getPedralCoverImage({ slug: 'outra-rota' })).toBeUndefined();
  });

  it('uses the bundled massanori hero image for Praia do Massanori', () => {
    expect(getRouteCoverImage({ slug: 'rota-massanori' })).toBeDefined();
    expect(getRouteCoverImage({ id: 'a17a314a-0000-4000-8000-000000000003' })).toBeDefined();
    expect(getMassanoriCoverImage({ slug: 'rota-massanori' })).toBeDefined();
  });

  it('uses the bundled ambe hero image for Ambé Floresta Park', () => {
    expect(isAmbeRoute({ slug: 'rota-ambe' })).toBe(true);
    expect(isAmbeRoute({ id: 'a17a314a-0000-4000-8000-000000000004' })).toBe(true);
    expect(getRouteCoverImage({ slug: 'rota-ambe' })).toBeDefined();
    expect(getRouteCoverImage({ id: 'a17a314a-0000-4000-8000-000000000004' })).toBeDefined();
    expect(getAmbeCoverImage({ slug: 'rota-ambe' })).toBeDefined();
    expect(getAmbeCoverImage({ slug: 'outra-rota' })).toBeUndefined();
  });

  it('uses the bundled queda dagua hero image for Balneário e Pousada Queda D\'água', () => {
    expect(isQuedaDaguaRoute({ slug: 'rota-queda-dagua' })).toBe(true);
    expect(isQuedaDaguaRoute({ id: 'a17a314a-0000-4000-8000-000000000005' })).toBe(true);
    expect(getRouteCoverImage({ slug: 'rota-queda-dagua' })).toBeDefined();
    expect(getRouteCoverImage({ id: 'a17a314a-0000-4000-8000-000000000005' })).toBeDefined();
    expect(getQuedaDaguaCoverImage({ slug: 'rota-queda-dagua' })).toBeDefined();
    expect(getQuedaDaguaCoverImage({ slug: 'outra-rota' })).toBeUndefined();
  });

  it('uses the bundled raizes xingu hero image for Sítio Raízes do Xingu', () => {
    expect(isRaizesXinguRoute({ slug: 'rota-raizes-do-xingu' })).toBe(true);
    expect(isRaizesXinguRoute({ id: 'a17a314a-0000-4000-8000-000000000006' })).toBe(true);
    expect(getRouteCoverImage({ slug: 'rota-raizes-do-xingu' })).toBeDefined();
    expect(getRouteCoverImage({ id: 'a17a314a-0000-4000-8000-000000000006' })).toBeDefined();
    expect(getRaizesXinguCoverImage({ slug: 'rota-raizes-do-xingu' })).toBeDefined();
    expect(getRaizesXinguCoverImage({ slug: 'outra-rota' })).toBeUndefined();
  });

  it('provides the bundled image only for Pindobal detail heroes', () => {
    expect(getPindobalCoverImage({ slug: 'rota-pindobal' })).toBeDefined();
    expect(getPindobalCoverImage({ slug: 'outra-rota', cover_image_url: 'https://example.test/route.jpg' })).toBeUndefined();
  });

  it('preserves the API image source for every other route', () => {
    expect(getRouteCoverImage({ slug: 'outra-rota', cover_image_url: 'https://example.test/route.jpg' }))
      .toEqual({ uri: 'https://example.test/route.jpg' });
  });

  it('uses bundled images for Alter do Chao, Ponta de Pedras, Vila Socorro, and Aramanai', () => {
    expect(getRouteCoverImage({ slug: 'rota-alter-do-chao' })).toBeDefined();
    expect(getRouteCoverImage({ slug: 'rota-ponta-de-pedras' })).toBeDefined();
    expect(getRouteCoverImage({ slug: 'rota-vila-socorro' })).toBeDefined();
    expect(getRouteCoverImage({ slug: 'rota-aramanai' })).toBeDefined();
  });

  it('keeps the unavailable-image state for other routes without a cover', () => {
    expect(getRouteCoverImage({ slug: 'outra-rota' })).toBeUndefined();
  });
});

describe('getRouteGalleryImages', () => {
  it('uses every gallery item supplied by the API', () => {
    const gallery = getRouteGalleryImages({
      slug: 'outra-rota',
      gallery: [
        { url: 'https://example.test/original.jpg', derivatives: { card: 'https://example.test/card.jpg' }, alt_text: 'Praia' },
        { url: 'https://example.test/second.jpg', alt_text: null },
      ],
    });

    expect(gallery).toHaveLength(2);
    expect(gallery[0]).toEqual({
      key: 'https://example.test/original.jpg',
      source: { uri: 'https://example.test/card.jpg' },
      alt: 'Praia',
    });
  });

  it('preserves the remote Pedral cover and its legacy complements', () => {
    const url = 'https://example.test/cover.jpg';
    const items = getRouteGalleryImages({
      slug: 'rota-pedral',
      cover_image_url: url,
      gallery: [{ url, credit: 'Fotógrafa da capa', license_code: 'CC-BY-4.0', alt_text: 'Capa revisada' }],
    });
    expect(items).toHaveLength(4);
    expect(items[0]).toEqual({
      key: url,
      source: { uri: url },
      alt: 'Capa revisada',
    });
    expect(items.filter(item => item.key === url)).toHaveLength(1);
  });

  it('adds the three licensed João Fona complements after its remote cover', () => {
    const url = 'https://example.test/fona-cover.webp';
    const card = 'https://example.test/fona-card.webp';
    const hero = 'https://example.test/fona-hero.webp';
    const route = {
      slug: 'rota-centro-historico-joao-fona',
      cover_image_url: url,
      gallery: [{ url, derivatives: { card, hero }, credit: 'Fábio Zuker / Amazônia Real', license_code: 'CC-BY-4.0' }],
    };
    const [cover, ...complements] = getRouteGalleryImages(route);
    expect(cover).toMatchObject({
      key: url,
      source: { uri: card },
      fullSource: { uri: hero },
      credit: { author: 'Fábio Zuker / Amazônia Real', license: 'CC BY 4.0' },
    });
    expect(getRouteCoverImage(route)).toEqual({ uri: url });
    expect(getRoutePhotoCount(route)).toBe(4);
    expect(complements.map(item => item.credit)).toEqual([
      {
        author: 'Wellington-stm',
        sourceTitle: 'Perspectiva do rio',
        url: 'https://commons.wikimedia.org/wiki/File:Perspectiva_do_rio_(40976603590).jpg',
        license: 'CC BY 2.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
      },
      {
        author: 'Aerea100',
        sourceTitle: 'Solar dos Brancos',
        url: 'https://commons.wikimedia.org/wiki/File:Solar_dos_Brancos.jpg',
        license: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
      {
        author: 'Wellington-stm',
        sourceTitle: 'Praça da Matriz',
        url: 'https://commons.wikimedia.org/wiki/File:Praça_da_Matriz_(36245255806).jpg',
        license: 'CC BY 2.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
      },
    ]);
    expect(complements.map(item => item.aiEdited)).toEqual([false, false, false]);
    expect(complements.map(item => item.capturedOn)).toEqual(['2018-06-10', '2022-11-14', '2017-07-30']);
    expect(complements.map(item => item.editNotice)).toEqual([
      expect.stringContaining('redução de 4% na saturação'),
      expect.stringContaining('A adaptação permanece sob CC BY-SA 4.0.'),
      expect.stringContaining('aumento de 2,5% no brilho'),
    ]);
    expect(complements.map(item => item.alt)).toEqual([
      expect.stringContaining('junho de 2018'),
      expect.stringContaining('novembro de 2022'),
      expect.stringContaining('julho de 2017'),
    ]);
  });

  it('keeps Jamaraquá credits and adds three photos only to its single cover', () => {
    const url = 'https://example.test/igarape.webp';
    const route = { slug: 'rota-jamaraqua', cover_image_url: url };
    expect(getRouteGalleryImages(route)).toEqual([]);
    const photos = getRouteGalleryImages({ ...route, gallery: [{ url }] });
    expect(photos).toHaveLength(4);
    expect(photos.slice(1).map(item => item.credit?.license)).toEqual([
      'CC BY 2.0', 'Uso autorizado', 'CC BY 2.0',
    ]);
    expect(getRouteGalleryImages({ ...route, gallery: [{ url: url + '?other' }] })).toHaveLength(1);
  });

  it('scopes the João Fona complements to the canonical slug and a matching single cover', () => {
    const url = 'https://example.test/fona-cover.webp';
    const route = { slug: 'rota-centro-historico-joao-fona', cover_image_url: url };
    const other = { url: 'https://example.test/fona-other.webp' };
    expect(getRouteGalleryImages(route)).toEqual([]);
    expect(getRouteGalleryImages({ ...route, gallery: [] })).toEqual([]);
    expect(getRouteGalleryImages({ ...route, gallery: [other] }).map(item => item.key)).toEqual([other.url]);
    expect(getRouteGalleryImages({ ...route, gallery: [{ url }, other] }).map(item => item.key))
      .toEqual([url, other.url]);
    expect(getRouteGalleryImages({ ...route, cover_image_url: '', gallery: [{ url: '' }] })).toHaveLength(1);
    expect(getRouteGalleryImages({ ...route, slug: 'joao-fona', gallery: [{ url }] })).toHaveLength(1);
  });

  it('follows the shared manifest order and resolves each exact static import', () => {
    const slug = 'rota-centro-historico-joao-fona';
    const additionalLicenses = [
      { license_code: 'CC-BY-3.0', license_url: 'https://creativecommons.org/licenses/by/3.0/' },
      { license_code: 'CC-BY-SA-2.0', license_url: 'https://creativecommons.org/licenses/by-sa/2.0/' },
      { license_code: 'CC-BY-SA-3.0', license_url: 'https://creativecommons.org/licenses/by-sa/3.0/' },
    ];
    const orderedPhotos = [...routeGalleryBundles[slug]].reverse()
      .map((photo, index) => ({ ...photo, ...additionalLicenses[index] }));
    const paths = orderedPhotos.map(photo => photo.bundle_path);
    const appRelativeImports = paths.map(path => path.replace(/^econexao-app\//, '../../../'));
    jest.doMock('./routeGalleryBundles.json', () => ({ [slug]: orderedPhotos }));
    appRelativeImports.forEach((path, index) => jest.doMock(path, () => ({ uri: paths[index] })));
    try {
      jest.isolateModules(() => {
        const coverUrl = 'https://example.test/fona-cover.webp';
        const resolver = jest.requireActual<typeof import('./routeCoverImage')>('./routeCoverImage');
        const photos = resolver.getRouteGalleryImages({
          slug,
          cover_image_url: coverUrl,
          gallery: [{ url: coverUrl }],
        });
        expect(photos.map(photo => photo.source)).toEqual(
          [coverUrl, ...paths].map(uri => ({ uri })),
        );
        expect(photos.slice(1).map(photo => photo.credit?.sourceTitle)).toEqual(
          orderedPhotos.map(photo => photo.source_title),
        );
        expect(photos.slice(1).map(photo => photo.credit?.license)).toEqual(['CC BY 3.0', 'CC BY-SA 2.0', 'CC BY-SA 3.0']);
        expect(photos.slice(1).map(photo => getGalleryLicenseUrl(photo.credit))).toEqual(
          additionalLicenses.map(photo => photo.license_url),
        );
      });
    } finally {
      jest.dontMock('./routeGalleryBundles.json');
      appRelativeImports.forEach(path => jest.dontMock(path));
    }
  });

  it('rejects a manifest path with no matching static import during module loading', () => {
    const slug = 'rota-centro-historico-joao-fona';
    jest.doMock('./routeGalleryBundles.json', () => ({
      [slug]: [{ ...routeGalleryBundles[slug][0], bundle_path: 'econexao-app/assets/images/unregistered.jpg' }],
    }));
    try {
      expect(() => jest.isolateModules(() => jest.requireActual('./routeCoverImage')))
        .toThrow('Foto sem importação estática no manifesto da rota rota-centro-historico-joao-fona: econexao-app/assets/images/unregistered.jpg');
    } finally {
      jest.dontMock('./routeGalleryBundles.json');
    }
  });

  it.each([
    ['http://example.test/original', 'https://creativecommons.org/licenses/by/4.0/'],
    ['https://user:password@example.test/original', 'https://creativecommons.org/licenses/by/4.0/'],
    ['https:///not-a-source', 'https://creativecommons.org/licenses/by/4.0/'],
    ['https://example.test/original', 'https://creativecommons.org/licenses/by-sa/4.0/'],
    ['https://example.test/original', ''],
  ])('preserves legacy cover text when its source or license cannot be read as a credit block', (sourceUrl, licenseUrl) => {
    const url = 'https://example.test/cover.webp';
    const credit = ['Autoria', sourceUrl, 'Fotografia de arquivo de 2017.', licenseUrl].join('\n').trim();
    const [cover] = getRouteGalleryImages({
      slug: 'rota-centro-historico-joao-fona',
      cover_image_url: url,
      gallery: [{ url, credit, license_code: 'CC-BY-4.0' }],
    });
    expect(cover.credit).toEqual({ author: credit, license: 'CC BY 4.0' });
    expect(cover.editNotice).toBeUndefined();
  });

  it('parses a four-line credit only for the manifest cover with the matching license', () => {
    const url = 'https://example.test/cover.webp';
    const credit = 'Autoria\nhttps://example.test/original\nFotografia de arquivo de 2017.\nhttps://creativecommons.org/licenses/by/4.0/';
    const route = { slug: 'rota-centro-historico-joao-fona', cover_image_url: url };
    const media = { url, credit, license_code: 'CC-BY-4.0' };
    const [cover] = getRouteGalleryImages({ ...route, gallery: [{ ...media, license_code: 'PROPRIETARY' }] });
    expect(cover.credit).toEqual({ author: credit, license: 'Uso autorizado' });

    const remoteGallery = getRouteGalleryImages({ ...route, gallery: [media, { ...media, url: 'https://example.test/second.webp' }] });
    expect(remoteGallery).toHaveLength(2);
    expect(remoteGallery.map(item => item.credit)).toEqual([undefined, undefined]);
    expect(getRouteGalleryImages({ ...route, slug: 'outra-rota', gallery: [media] })[0].credit).toBeUndefined();
  });

  it('shows the source and the AI notice for a remote Cupiúba frame', () => {
    const sourceUrl = 'https://www.youtube.com/watch?v=r7wMlWc8h60&t=14s';
    const editNotice = 'Recriação ilustrativa com IA a partir do quadro aos 14 s.';
    const [frame] = getRouteGalleryImages({
      slug: 'rota-balneario-cupiuba',
      gallery: [{
        url: 'https://example.test/frame.webp',
        derivatives: { card: 'https://example.test/card.webp', hero: 'https://example.test/hero.webp' },
        credit: ['Elzilene Aranha', sourceUrl, editNotice].join('\n'),
        license_code: 'PROPRIETARY',
      }],
    });

    expect(frame).toMatchObject({
      credit: { author: 'Elzilene Aranha', url: sourceUrl, license: 'Uso autorizado' },
      editNotice,
      aiEdited: true,
      fullSource: { uri: 'https://example.test/hero.webp' },
    });
  });

  it('uses the explicit license link and avoids a Creative Commons URL for other terms', () => {
    expect(getGalleryLicenseUrl({ author: 'Acervo', license: 'Uso autorizado' })).toBeUndefined();
    expect(getGalleryLicenseUrl({ author: 'Acervo', license: 'Licença institucional SEMTUR', licenseUrl: 'https://example.test/termos' }))
      .toBe('https://example.test/termos');
  });

  it.each([['rota-pindobal', 4], ['rota-massanori', 3], ['rota-ambe', 3], ['rota-queda-dagua', 3], ['rota-raizes-do-xingu', 4]])(
    'keeps the API singleton for %s and only uses its local gallery if the API supplies none',
    (slug, expected) => {
      const url = 'https://example.test/cover.jpg';
      const local = getRouteGalleryImages({ slug });
      const items = getRouteGalleryImages({ slug, cover_image_url: url, gallery: [{ url }] });
      expect(local).toHaveLength(expected);
      expect(items).toHaveLength(1);
      expect(items[0].source).toEqual({ uri: url });
    },
  );

  it('provides the four bundled editorial photos only as Pindobal fallback', () => {
    expect(getRouteGalleryImages({ slug: 'rota-pindobal' })).toHaveLength(4);
    expect(getRouteGalleryImages({ slug: 'outra-rota' })).toHaveLength(0);
  });

  it('keeps the Pedral hero and three credited images for both IDs and slug', () => {
    const items = getRouteGalleryImages({ slug: 'rota-pedral' });
    expect(items).toHaveLength(4);
    expect(items[0].source).toBe(getPedralCoverImage({ slug: 'rota-pedral' }));
    expect(new Set(items.map(item => item.alt)).size).toBe(4);
    expect(items.slice(1).every(item => item.credit?.url?.startsWith('https://'))).toBe(true);
    expect(items.map(item => item.aiEdited)).toEqual([undefined, true, true, true]);
    for (const id of ['route-pedral', 'a17a314a-0000-4000-8000-000000000002']) {
      expect(getRouteGalleryImages({ id, gallery: [] })).toEqual(items);
    }
  });

  it('provides the three bundled editorial photos for Praia do Massanori gallery', () => {
    const gallery = getRouteGalleryImages({ slug: 'rota-massanori' });
    expect(gallery).toHaveLength(3);
    expect(gallery[0].alt).toContain('Praia do Massanori');
  });

  it('provides the three bundled editorial photos for Ambé Floresta Park gallery', () => {
    const gallery = getRouteGalleryImages({ slug: 'rota-ambe' });
    expect(gallery).toHaveLength(3);
    expect(gallery[0].alt).toContain('Ambé Floresta Park');
  });

  it('provides the three bundled editorial photos for Balneário e Pousada Queda D\'água gallery', () => {
    const gallery = getRouteGalleryImages({ slug: 'rota-queda-dagua' });
    expect(gallery).toHaveLength(3);
    expect(gallery[0].alt).toContain('Queda D\'água');
  });

  it('provides the four bundled editorial photos for Sítio Raízes do Xingu gallery', () => {
    const gallery = getRouteGalleryImages({ slug: 'rota-raizes-do-xingu' });
    expect(gallery).toHaveLength(4);
    expect(gallery[0].alt).toContain('Cachoeira Planaltina');
  });
});

describe('getRouteDescription', () => {
  it('returns a brief description under 250 chars for Balneário Luiz do Pedral', () => {
    const desc = getRouteDescription({ slug: 'rota-pedral' });
    expect(desc).toContain('Pedral');
    expect(desc.length).toBeLessThanOrEqual(250);
    expect(desc.length).toBeGreaterThan(20);
  });

  it('returns a brief description under 250 chars for Praia do Massanori', () => {
    const desc = getRouteDescription({ slug: 'rota-massanori' });
    expect(desc).toContain('Massanori');
    expect(desc.length).toBeLessThanOrEqual(250);
    expect(desc.length).toBeGreaterThan(20);
  });

  it('returns a brief description under 250 chars for Ambé Floresta Park', () => {
    const desc = getRouteDescription({ slug: 'rota-ambe' });
    expect(desc).toContain('Ambé');
    expect(desc.length).toBeLessThanOrEqual(250);
    expect(desc.length).toBeGreaterThan(20);
  });

  it('returns a brief description under 250 chars for Balneário e Pousada Queda D\'água', () => {
    expect(isQuedaDaguaRoute({ slug: 'rota-queda-dagua' })).toBe(true);
    expect(isQuedaDaguaRoute({ id: 'a17a314a-0000-4000-8000-000000000005' })).toBe(true);
    const desc = getRouteDescription({ slug: 'rota-queda-dagua' });
    expect(desc).toContain('Queda D\'água');
    expect(desc.length).toBeLessThanOrEqual(250);
    expect(desc.length).toBeGreaterThan(20);
  });

  it('returns a brief description under 250 chars for Sítio Raízes do Xingu with Cachoeira Planaltina', () => {
    expect(isRaizesXinguRoute({ slug: 'rota-raizes-do-xingu' })).toBe(true);
    expect(isRaizesXinguRoute({ id: 'a17a314a-0000-4000-8000-000000000006' })).toBe(true);
    const desc = getRouteDescription({ slug: 'rota-raizes-do-xingu' });
    expect(desc).toContain('Raízes do Xingu');
    expect(desc).toContain('Brasil Novo');
    expect(desc).toContain('Cachoeira Planaltina');
    expect(desc.length).toBeLessThanOrEqual(250);
    expect(desc.length).toBeGreaterThan(20);
  });

  it('returns a brief description under 250 chars for Praia de Pindobal', () => {
    const desc = getRouteDescription({ slug: 'rota-pindobal' });
    expect(desc).toContain('Pindobal');
    expect(desc.length).toBeLessThanOrEqual(250);
    expect(desc.length).toBeGreaterThan(20);
  });

  it('returns custom description for preview routes', () => {
    const alterDesc = getRouteDescription({ slug: 'rota-alter-do-chao' });
    expect(alterDesc.length).toBeLessThanOrEqual(250);
    expect(alterDesc).toContain('Alter do Chão');
  });

  it('returns API description/summary if provided and not matched to known slugs', () => {
    expect(getRouteDescription({ slug: 'outra-rota', description: 'Descrição da API' })).toBe('Descrição da API');
    expect(getRouteDescription({ slug: 'outra-rota', summary: 'Resumo da API' })).toBe('Resumo da API');
    expect(getRouteDescription(null)).toBe('');
  });
});

describe('getRoutePhotoCount', () => {
  it('returns count from route.gallery when provided by API', () => {
    expect(
      getRoutePhotoCount({
        gallery: [
          { url: 'https://example.test/1.jpg' },
          { url: 'https://example.test/2.jpg' },
          { url: 'https://example.test/3.jpg' },
        ],
      })
    ).toBe(3);
  });

  it('returns 4 for Pindobal and Sítio Raízes do Xingu fallback galleries', () => {
    expect(getRoutePhotoCount({ slug: 'rota-pindobal' })).toBe(4);
    expect(getRoutePhotoCount({ slug: 'rota-raizes-do-xingu' })).toBe(4);
  });

  it('returns 3 for Massanori, Ambé, and Queda D\'água galleries', () => {
    expect(getRoutePhotoCount({ slug: 'rota-massanori' })).toBe(3);
    expect(getRoutePhotoCount({ slug: 'rota-ambe' })).toBe(3);
    expect(getRoutePhotoCount({ slug: 'rota-queda-dagua' })).toBe(3);
  });

  it('supplements only a single matching Pedral cover and preserves editorial galleries', () => {
    const route = { slug: 'rota-pedral', cover_image_url: 'https://example.test/cover.jpg' };
    const cover = { url: route.cover_image_url, alt_text: 'Capa do Pedral' };
    const other = { url: 'https://example.test/other.jpg' };
    expect(getRoutePhotoCount(route)).toBe(4);
    const items = getRouteGalleryImages({ ...route, gallery: [cover] });
    expect(items).toEqual([
      { key: cover.url, source: { uri: cover.url }, alt: cover.alt_text },
      ...getRouteGalleryImages(route).slice(1),
    ]);
    expect(getRoutePhotoCount({ ...route, gallery: [other] })).toBe(1);
    expect(getRoutePhotoCount({ ...route, gallery: [cover, other] })).toBe(2);
  });

  it.each(['alter-do-chao', 'praia-do-amor', 'ponta-de-pedras', 'vila-socorro', 'aramanai'])(
    'keeps the cover first and credits three distinct sources for %s',
    (name) => {
      const slug = 'rota-' + name;
      const items = getRouteGalleryImages({ slug, gallery: [] });
      expect(getRoutePhotoCount({ slug })).toBe(4);
      expect(items[0].source).toBe(getRouteCoverImage({ slug }));
      expect(new Set(items.map(item => item.key)).size).toBe(4);
      expect(new Set(items.map(item => item.alt)).size).toBe(4);
      expect(items.slice(1).every(item => item.credit?.url?.startsWith('https://'))).toBe(true);
      expect(items.map(item => item.aiEdited)).toEqual([undefined, true, true, true]);
      expect(new Set(items.slice(1).map(item => item.credit?.url)).size).toBe(3);
      const id = 'preview-route-' + (name === 'praia-do-amor' ? 'alter-do-chao' : name);
      expect(getRouteGalleryImages({ id })).toEqual(items);
      const cover = { url: 'https://example.test/cover.jpg', alt_text: 'Capa oficial' };
      const detail = { slug, cover_image_url: cover.url, gallery: [cover] };
      expect(getRouteGalleryImages(detail)).toEqual([
        { key: cover.url, source: { uri: cover.url }, alt: cover.alt_text },
        ...items.slice(1),
      ]);
      expect(getRoutePhotoCount(detail)).toBe(4);
      const gallery = [cover, { url: 'https://example.test/second.jpg' }];
      expect(getRouteGalleryImages({ ...detail, gallery }).map(item => item.key))
        .toEqual(gallery.map(item => item.url));
      expect(getRouteGalleryImages({ slug, gallery: [{ url: 'https://example.test/live.jpg' }] }))
        .toEqual([expect.objectContaining({ source: { uri: 'https://example.test/live.jpg' } })]);
    }
  );

  it('keeps the two Praia do Amor slugs on one gallery', () => {
    expect(getRouteGalleryImages({ slug: 'rota-praia-do-amor' }))
      .toEqual(getRouteGalleryImages({ slug: 'rota-alter-do-chao' }));
  });

  it('returns 1 when only cover_image_url is present', () => {
    expect(getRoutePhotoCount({ cover_image_url: 'https://example.test/cover.jpg' })).toBe(1);
  });

  it('returns 0 for null or empty routes', () => {
    expect(getRoutePhotoCount(null)).toBe(0);
    expect(getRoutePhotoCount({})).toBe(0);
  });
});

describe('getRouteCity', () => {
  it('returns "Brasil Novo" for Sítio Raízes do Xingu even if API reports Altamira', () => {
    expect(getRouteCity({ slug: 'rota-raizes-do-xingu', city: 'Altamira' })).toBe('Brasil Novo');
    expect(getRouteCity({ id: 'a17a314a-0000-4000-8000-000000000006', city: 'Altamira' })).toBe('Brasil Novo');
  });

  it('preserves other route cities as reported', () => {
    expect(getRouteCity({ slug: 'rota-pedral', city: 'Altamira' })).toBe('Altamira');
    expect(getRouteCity({ slug: 'rota-pindobal', city: 'Belterra' })).toBe('Belterra');
    expect(getRouteCity(null)).toBe('');
  });
});

describe('getRegionDisplayName', () => {
  it('canonicalizes Altamira region names to "Região do Xingu (Altamira)"', () => {
    expect(getRegionDisplayName({ slug: 'altamira-xingu', name: 'Região de Altamira / Xingu' })).toBe(
      'Região do Xingu (Altamira)'
    );
    expect(getRegionDisplayName({ id: 'reg-altamira-xingu', name: 'Altamira / Rio Xingu' })).toBe(
      'Região do Xingu (Altamira)'
    );
  });

  it('canonicalizes Santarém/Belterra region names to "Região do Tapajós (Santarém)"', () => {
    expect(getRegionDisplayName({ slug: 'santarem-belterra', name: 'Santarém e Belterra' })).toBe(
      'Região do Tapajós (Santarém)'
    );
    expect(getRegionDisplayName({ id: 'reg-santarem-belterra', name: 'Santarém / Belterra' })).toBe(
      'Região do Tapajós (Santarém)'
    );
  });

  it('returns raw name for unknown region or empty string for null', () => {
    expect(getRegionDisplayName({ name: 'Outra Região' })).toBe('Outra Região');
    expect(getRegionDisplayName(null)).toBe('');
  });
});

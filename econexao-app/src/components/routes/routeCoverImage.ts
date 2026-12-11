import type { ImageSourcePropType } from 'react-native';

type RouteCover = {
  id?: string | null;
  slug?: string | null;
  title?: string | null;
  name?: string | null;
  cover_image_url?: string | null;
};

type RouteGallery = RouteCover & {
  gallery?: Array<{
    url: string;
    derivatives?: Record<string, string>;
    alt_text?: string | null;
  }>;
};

const pindobalCoverImage = require('../../../assets/images/pindobal1.png');
const pedralCoverImage = require('../../../assets/images/pedral_route_hero.png');
const massanoriCoverImage = require('../../../assets/images/massanori_route_hero.png');
const massanoriGalleryImages = [
  require('../../../assets/images/massanori_route_hero.png'),
  require('../../../assets/images/massanori_02.png'),
  require('../../../assets/images/massanori_03.png'),
];
const ambeCoverImage = require('../../../assets/images/ambe_route_hero.png');
const ambeGalleryImages = [
  require('../../../assets/images/ambe_route_hero.png'),
  require('../../../assets/images/ambe_02.png'),
  require('../../../assets/images/ambe_03.png'),
];
const quedaDaguaCoverImage = require('../../../assets/images/queda_dagua_route_hero.png');
const quedaDaguaGalleryImages = [
  require('../../../assets/images/queda_dagua_route_hero.png'),
  require('../../../assets/images/queda_dagua_02.png'),
  require('../../../assets/images/queda_dagua_03.png'),
];
const raizesXinguCoverImage = require('../../../assets/images/raizes_xingu_route_hero.png');
const raizesXinguGalleryImages = [
  require('../../../assets/images/raizes_xingu_route_hero.png'),
  require('../../../assets/images/raizes_xingu_02.png'),
  require('../../../assets/images/raizes_xingu_03.png'),
  require('../../../assets/images/raizes_xingu_04.png'),
];
const pindobalGalleryImages = [
  require('../../../assets/images/pindobal1.png'),
  require('../../../assets/images/pindobal2.png'),
  require('../../../assets/images/pindobal3.png'),
  require('../../../assets/images/pindobal4.png'),
];
const alterCoverImage = require('../../../assets/images/alter2.png');
const pontaDePedrasCoverImage = require('../../../assets/images/pontadepedras3.png');
const vilaSocorroCoverImage = require('../../../assets/images/vila-socorro-1.png');
const aramanaiCoverImage = require('../../../assets/images/aramanai-1.png');

type GalleryItem = {
  key: string;
  source: ImageSourcePropType;
  alt: string;
  credit?: { author: string; url: string; license?: string };
};

const pedralStory = {
  author: 'A Voz do Xingu',
  url: 'https://avozdoxingu.com.br/balneario-pedral-um-refugio-de-aguas-cristalinas-e-boa-gastronomia-as-margens-do-xingu/',
};

const pedralGallery: GalleryItem[] = [
  {
    key: 'pedral-1',
    source: pedralCoverImage,
    alt: 'Seixos dourados sob as águas rasas do Xingu no Balneário Luiz do Pedral',
  },
  {
    key: 'pedral-2',
    source: require('../../../assets/images/pedral_02.jpg'),
    alt: 'Faixa de areia do Pedral com guarda-sóis junto às árvores na margem do Xingu',
    credit: pedralStory,
  },
  {
    key: 'pedral-3',
    source: require('../../../assets/images/pedral_03.jpg'),
    alt: 'Banhistas no Xingu junto a uma árvore na margem do Pedral',
    credit: pedralStory,
  },
  {
    key: 'pedral-4',
    source: require('../../../assets/images/pedral_04.jpg'),
    alt: 'Travessa de peixe frito com camarões, folhas e limão no Balneário Luiz do Pedral',
    credit: {
      author: 'Balneário Luiz do Pedral / Visit Altamira',
      url: 'https://www.visitaltamira.com.br/pt/empresa/balneario-luiz-do-pedral',
    },
  },
];

const alterGallery: GalleryItem[] = [
  { key: 'amor-1', source: alterCoverImage, alt: 'Faixa de areia da Ilha do Amor vista de cima' },
  {
    key: 'amor-2',
    source: require('../../../assets/images/tapajos_amor_02.jpg'),
    alt: 'Barco branco de dois mastros diante da Ilha do Amor',
    credit: {
      author: 'Lais Castro',
      url: 'https://commons.wikimedia.org/wiki/File:Ilha_do_Amor%2C_%C3%81lter_do_Ch%C3%A3o.JPG',
      license: 'CC BY-SA 4.0',
    },
  },
  {
    key: 'amor-3',
    source: require('../../../assets/images/tapajos_amor_03.jpg'),
    alt: 'Ilha do Amor vista entre os galhos da orla de Alter do Chão',
    credit: {
      author: 'Juniorc 0111',
      url: 'https://commons.wikimedia.org/wiki/File:Ilha_do_amor_%28_Alter_do_ch%C3%A3o_%29.jpg',
      license: 'CC BY-SA 4.0',
    },
  },
  {
    key: 'amor-4',
    source: require('../../../assets/images/tapajos_amor_04.jpg'),
    alt: 'Luz alaranjada sobre o rio e quiosques em silhueta',
    credit: {
      author: 'idobi',
      url: 'https://commons.wikimedia.org/wiki/File:Alter_do_Ch%C3%A3o_561a.jpg',
      license: 'CC BY-SA 3.0',
    },
  },
];

const pontaDePedrasGallery: GalleryItem[] = [
  { key: 'pedras-1', source: pontaDePedrasCoverImage, alt: 'Vista aérea da praia de Ponta de Pedras' },
  {
    key: 'pedras-2',
    source: require('../../../assets/images/tapajos_pedras_02.jpg'),
    alt: 'Rochas e banhistas na curva da praia de Ponta de Pedras',
    credit: {
      author: 'lubasi',
      url: 'https://commons.wikimedia.org/wiki/File%3AA_dimens%C3%A3o_e_a_beleza_da_praia_de_Ponta_de_Pedras_-_Santar%C3%A9m_-_Par%C3%A1_-_Amazonia_-_Brasil_%284390761380%29.jpg',
      license: 'CC BY-SA 2.0',
    },
  },
  {
    key: 'pedras-3',
    source: require('../../../assets/images/tapajos_pedras_03.jpg'),
    alt: 'Canoa ao lado de uma árvore diante das rochas',
    credit: {
      author: 'lubasi',
      url: 'https://commons.wikimedia.org/wiki/File%3APraia_de_Ponta_de_Pedras_Santar%C3%A9m_Par%C3%A1_Brasil_%284389999419%29.jpg',
      license: 'CC BY-SA 2.0',
    },
  },
  {
    key: 'pedras-4',
    source: require('../../../assets/images/tapajos_pedras_04.jpg'),
    alt: 'Sol e reflexo no Tapajós entre galhos escuros',
    credit: {
      author: 'lubasi',
      url: 'https://commons.wikimedia.org/wiki/File:Por_do_sol_na_Praia_de_Ponta_de_Pedras_Santar%C3%A9m_Par%C3%A1_Amazonia_Brasil_(4494391574).jpg',
      license: 'CC BY-SA 2.0',
    },
  },
];

const aramanaiGallery: GalleryItem[] = [
  { key: 'aramanai-1', source: aramanaiCoverImage, alt: 'Igarapé entre a mata e a areia de Aramanaí' },
  {
    key: 'aramanai-2',
    source: require('../../../assets/images/tapajos_aramanai_02.jpg'),
    alt: 'Praia de Aramanaí vista entre árvores, com uma canoa à direita',
    credit: {
      author: 'Alirio Furtado',
      url: 'https://commons.wikimedia.org/wiki/File:Praia_de_Aramana%C3%AD.jpg',
      license: 'CC BY-SA 4.0',
    },
  },
  {
    key: 'aramanai-3',
    source: require('../../../assets/images/tapajos_aramanai_03.jpg'),
    alt: 'Vegetação aquática no Igarapé do Encanto durante a cheia',
    credit: {
      author: 'Corrêa, Gonçalves, Andrade e Costa',
      url: 'https://www.redalyc.org/journal/6257/625764859011/html/',
      license: 'CC BY 4.0',
    },
  },
  {
    key: 'aramanai-4',
    source: require('../../../assets/images/tapajos_aramanai_04.jpg'),
    alt: 'Pôr do sol entre nuvens sobre o Tapajós em Aramanaí',
    credit: {
      author: 'Alirio Furtado',
      url: 'https://commons.wikimedia.org/wiki/File:P%C3%B4r_do_Sol_na_praia_de_Aramana%C3%AD.jpg',
      license: 'CC BY-SA 4.0',
    },
  },
];

const vilaSocorroGallery: GalleryItem[] = [
  { key: 'vila-1', source: vilaSocorroCoverImage, alt: 'Casa entre árvores na outra margem do lago em Vila Socorro' },
  {
    key: 'vila-2',
    source: require('../../../assets/images/tapajos_vila_02.jpg'),
    alt: 'Vista aérea de Vila Socorro com a igreja e o caminho até a margem',
    credit: {
      author: 'Agência Santarém',
      url: 'https://santarem.pa.gov.br/noticias/infraestrutura-rural/prefeitura-de-santarem-abre-licitacao-para-construcao-de-drenagem-canaletas-dissipadores-pavimentacao-em-concreto-simples-calcada-e-grama-e-recuperacao-do-cais-em-escadaria-da-vila-socorro-qmue6s',
    },
  },
  {
    key: 'vila-3',
    source: require('../../../assets/images/tapajos_vila_03.jpg'),
    alt: 'Casa com telhado de barro e cerca de madeira na cheia',
    credit: {
      author: 'Katrine Bentes / Semtur',
      url: 'https://santarem.pa.gov.br/noticias/turismo/vila-socorro-recebe-cursos-intensivos-de-culinaria-regional-e-turismo-de-base-comunitaria-3flk3p',
    },
  },
  {
    key: 'vila-4',
    source: require('../../../assets/images/tapajos_vila_04.jpg'),
    alt: 'Letreiro de Vila Socorro na entrada da comunidade',
    credit: {
      author: 'Semtur Santarém',
      url: 'https://santarem.pa.gov.br/noticias/turismo/rumo-ao-lago-grande-saiba-como-chegar-a-vila-socorro-sede-do-ii-festival-gastronomico-e-turistico-ooze5z',
    },
  },
];

const tapajosGallery = (route: RouteCover) => {
  if (route.slug === 'rota-alter-do-chao' || route.slug === 'rota-praia-do-amor' || route.id === 'preview-route-alter-do-chao') {
    return alterGallery;
  }
  if (route.slug === 'rota-ponta-de-pedras' || route.id === 'preview-route-ponta-de-pedras') {
    return pontaDePedrasGallery;
  }
  if (route.slug === 'rota-aramanai' || route.id === 'preview-route-aramanai') {
    return aramanaiGallery;
  }
  if (route.slug === 'rota-vila-socorro' || route.id === 'preview-route-vila-socorro') {
    return vilaSocorroGallery;
  }
  return undefined;
};

export const isPindobalRoute = (route: RouteCover) =>
  route.id === 'route-pindobal' ||
  route.slug === 'rota-pindobal' ||
  route.slug === 'rota-santarem-pindobal';

export const isPedralRoute = (route: RouteCover) =>
  route.id === 'a17a314a-0000-4000-8000-000000000002' ||
  route.id === 'route-pedral' ||
  route.slug === 'rota-pedral';

export const isMassanoriRoute = (route: RouteCover) =>
  route.id === 'a17a314a-0000-4000-8000-000000000003' ||
  route.id === 'route-massanori' ||
  route.slug === 'rota-massanori' ||
  route.slug === 'rota-macanori';

export const isAmbeRoute = (route: RouteCover) =>
  route.id === 'a17a314a-0000-4000-8000-000000000004' ||
  route.id === 'route-ambe' ||
  route.slug === 'rota-ambe' ||
  route.slug === 'rota-ambe-floresta-park';

export const isQuedaDaguaRoute = (route: RouteCover) =>
  route.id === 'a17a314a-0000-4000-8000-000000000005' ||
  route.id === 'route-queda-dagua' ||
  route.slug === 'rota-queda-dagua' ||
  route.slug === 'rota-queda-d-agua' ||
  route.slug === 'rota-balneario-queda-dagua';

export const isRaizesXinguRoute = (route: RouteCover) =>
  route.id === 'a17a314a-0000-4000-8000-000000000006' ||
  route.id === 'route-raizes-do-xingu' ||
  route.slug === 'rota-raizes-do-xingu' ||
  route.slug === 'rota-sitio-raizes-do-xingu' ||
  Boolean(route.title && (route.title.toLowerCase().includes('raízes') || route.title.toLowerCase().includes('raizes')));

/** Keeps editorial covers bundled with the app while other routes use API media. */
export const getRouteCoverImage = (route: RouteCover): ImageSourcePropType | undefined => {
  if (isPindobalRoute(route)) {
    return pindobalCoverImage;
  }
  if (isPedralRoute(route)) {
    return pedralCoverImage;
  }
  if (isMassanoriRoute(route)) {
    return massanoriCoverImage;
  }
  if (isAmbeRoute(route)) {
    return ambeCoverImage;
  }
  if (isQuedaDaguaRoute(route)) {
    return quedaDaguaCoverImage;
  }
  if (isRaizesXinguRoute(route)) {
    return raizesXinguCoverImage;
  }
  const gallery = tapajosGallery(route);
  if (gallery) return gallery[0].source;

  return route.cover_image_url ? { uri: route.cover_image_url } : undefined;
};

export const getPindobalCoverImage = (route: RouteCover): ImageSourcePropType | undefined =>
  isPindobalRoute(route) ? pindobalCoverImage : undefined;

export const getPedralCoverImage = (route: RouteCover): ImageSourcePropType | undefined =>
  isPedralRoute(route) ? pedralCoverImage : undefined;

export const getMassanoriCoverImage = (route: RouteCover): ImageSourcePropType | undefined =>
  isMassanoriRoute(route) ? massanoriCoverImage : undefined;

export const getAmbeCoverImage = (route: RouteCover): ImageSourcePropType | undefined =>
  isAmbeRoute(route) ? ambeCoverImage : undefined;

export const getQuedaDaguaCoverImage = (route: RouteCover): ImageSourcePropType | undefined =>
  isQuedaDaguaRoute(route) ? quedaDaguaCoverImage : undefined;

export const getRaizesXinguCoverImage = (route: RouteCover): ImageSourcePropType | undefined =>
  isRaizesXinguRoute(route) ? raizesXinguCoverImage : undefined;

export const getRouteGalleryImages = (route: RouteGallery): GalleryItem[] => {
  if (route.gallery?.length) {
    const remote = route.gallery.map((media, index) => ({
      key: media.url,
      source: { uri: media.derivatives?.card ?? media.url } as ImageSourcePropType,
      alt: media.alt_text || `Foto ${index + 1} da rota ${route.slug || ''}`.trim(),
    }));
    // The API includes the cover itself as the first gallery item.
    if (remote.length === 1 && route.gallery[0].url === route.cover_image_url) {
      const local = isPedralRoute(route) ? pedralGallery : tapajosGallery(route);
      if (local) return [...remote, ...local.slice(1)];
    }
    return remote;
  }

  if (isPindobalRoute(route)) {
    return pindobalGalleryImages.map((source, index) => ({
      key: `pindobal-${index + 1}`,
      source: source as ImageSourcePropType,
      alt: `Foto ${index + 1} da Praia de Pindobal`,
    }));
  }

  if (isPedralRoute(route)) return pedralGallery;

  if (isMassanoriRoute(route)) {
    return massanoriGalleryImages.map((source, index) => ({
      key: `massanori-${index + 1}`,
      source: source as ImageSourcePropType,
      alt: `Foto ${index + 1} da Praia do Massanori e Rio Xingu`,
    }));
  }

  if (isAmbeRoute(route)) {
    return ambeGalleryImages.map((source, index) => ({
      key: `ambe-${index + 1}`,
      source: source as ImageSourcePropType,
      alt: `Foto ${index + 1} do Ambé Floresta Park e igarapé natural`,
    }));
  }

  if (isQuedaDaguaRoute(route)) {
    return quedaDaguaGalleryImages.map((source, index) => ({
      key: `queda-dagua-${index + 1}`,
      source: source as ImageSourcePropType,
      alt: `Foto ${index + 1} do Balneário e Pousada Queda D'água`,
    }));
  }

  if (isRaizesXinguRoute(route)) {
    return raizesXinguGalleryImages.map((source, index) => ({
      key: `raizes-xingu-${index + 1}`,
      source: source as ImageSourcePropType,
      alt: `Foto ${index + 1} do Sítio Raízes do Xingu e Cachoeira Planaltina`,
    }));
  }

  return tapajosGallery(route) ?? [];
};

/**
 * Calculates the total photo count available for a route (gallery images or cover fallback).
 */
export const getRoutePhotoCount = (
  route?: (RouteCover & { gallery?: Array<any> }) | null
): number => {
  if (!route) return 0;
  const gallery = getRouteGalleryImages(route as RouteGallery);
  if (gallery.length > 0) {
    return gallery.length;
  }
  if (getRouteCoverImage(route)) {
    return 1;
  }
  return 0;
};

/**
 * Standardizes the display name of routes across cards and detail screens.
 * Specifically canonicalizes the Pedral route to "Balneário Luiz do Pedral".
 */
export const getRouteDisplayName = (
  route?: (RouteCover & { title?: string | null }) | null
): string => {
  if (!route) return '';
  if (
    isPedralRoute(route) ||
    route.slug === 'rota-pedral' ||
    route.title === 'Rota do Pedral'
  ) {
    return 'Balneário Luiz do Pedral';
  }
  if (
    isMassanoriRoute(route) ||
    route.slug === 'rota-massanori' ||
    route.slug === 'rota-macanori' ||
    route.title === 'Rota Massanori' ||
    route.title === 'Rota Praia do Massanori'
  ) {
    return 'Praia do Massanori';
  }
  if (
    isAmbeRoute(route) ||
    route.slug === 'rota-ambe' ||
    route.slug === 'rota-ambe-floresta-park' ||
    route.title === 'Rota Ambé' ||
    route.title === 'Rota Ambé Floresta Park'
  ) {
    return 'Ambé Floresta Park';
  }
  if (
    isQuedaDaguaRoute(route) ||
    route.slug === 'rota-queda-dagua' ||
    route.slug === 'rota-queda-d-agua' ||
    route.title === 'Rota Queda D\'água' ||
    route.title === 'Rota Balneário e Pousada Queda D\'água'
  ) {
    return 'Balneário e Pousada Queda D\'água';
  }
  if (
    isRaizesXinguRoute(route) ||
    route.slug === 'rota-raizes-do-xingu' ||
    route.slug === 'rota-sitio-raizes-do-xingu' ||
    route.title === 'Rota Raízes do Xingu' ||
    route.title === 'Rota Sítio Raízes do Xingu'
  ) {
    return 'Sítio Raízes do Xingu';
  }
  return route.title ?? '';
};

/**
 * Returns a curated, concise location description (max 250 characters)
 * for destination routes like Pedral, Massanori, Ambé, Queda D'água, Raízes do Xingu and Pindobal.
 */
export const getRouteDescription = (
  route?: (RouteCover & { description?: string | null; summary?: string | null }) | null
): string => {
  if (!route) return '';

  if (isPedralRoute(route) || route.slug === 'rota-pedral') {
    return 'Refúgio natural às margens do Rio Xingu, o Balneário Luiz do Pedral encanta pelas águas cristalinas entre pedrais dourados, formando piscinas naturais perfeitas para banho e contemplação da Amazônia.';
  }

  if (isMassanoriRoute(route) || route.slug === 'rota-massanori' || route.slug === 'rota-macanori') {
    return 'Banhada pelas águas do Rio Xingu, a Praia do Massanori encanta com sua ampla faixa de areia dourada na estiagem, águas refrescantes, quiosques com peixes típicos e um visual deslumbrante em Altamira.';
  }

  if (isAmbeRoute(route) || route.slug === 'rota-ambe' || route.slug === 'rota-ambe-floresta-park') {
    return 'O Ambé Floresta Park combina a exuberância da floresta amazônica com piscinas naturais de igarapé, gastronomia regional e trilhas ecológicas, oferecendo lazer e descanso em Altamira.';
  }

  if (isQuedaDaguaRoute(route) || route.slug === 'rota-queda-dagua' || route.slug === 'rota-queda-d-agua') {
    return 'Refúgio ecológico e de lazer em Altamira, o Balneário e Pousada Queda D\'água oferece banho refrescante em águas naturais, estrutura de pousada e contato com a natureza da Amazônia.';
  }

  if (isRaizesXinguRoute(route) || route.slug === 'rota-raizes-do-xingu' || route.slug === 'rota-sitio-raizes-do-xingu') {
    return 'Refúgio ecológico em Brasil Novo, o Sítio Raízes do Xingu abriga a espetacular Cachoeira Planaltina, proporcionando banho em águas cristalinas, trilhas na floresta e vivência na Amazônia.';
  }

  if (isPindobalRoute(route)) {
    return 'Com areias brancas e águas calmas do Rio Tapajós, a Praia de Pindobal é famosa por suas charmosas cabanas de palha à beira-rio, gastronomia regional e um inesquecível pôr do sol amazônico.';
  }

  if (
    route.slug === 'rota-alter-do-chao' ||
    route.slug === 'rota-praia-do-amor' ||
    route.id === 'preview-route-alter-do-chao'
  ) {
    return 'Localizada em Alter do Chão, no Rio Tapajós, a Praia do Amor se destaca por seus bancos de areia branca, águas doces e mornas, e quiosques com vista privilegiada para o paraíso amazônico.';
  }

  if (
    route.slug === 'rota-ponta-de-pedras' ||
    route.id === 'preview-route-ponta-de-pedras'
  ) {
    return 'Com formações rochosas singulares e águas tranquilas do Tapajós, Ponta de Pedras oferece uma praia rústica e preservada, ideal para relaxar e saborear peixes típicos da região.';
  }

  if (
    route.slug === 'rota-vila-socorro' ||
    route.id === 'preview-route-vila-socorro'
  ) {
    return 'Comunidade tradicional ribeirinha na região do Tapajós, Vila Socorro combina turismo comunitário, vivência cultural amazônica e trilhas na floresta nativa.';
  }

  if (
    route.slug === 'rota-aramanai' ||
    route.id === 'preview-route-aramanai'
  ) {
    return 'Praia tranquila de Belterra com faixa de areia dourada e vegetação preservada, Aramanaí é um refúgio acolhedor para desfrutar da natureza e da brisa do Tapajós.';
  }

  return route.description || route.summary || '';
};

/**
 * Returns the standardized municipality / city name for routes, ensuring
 * Sítio Raízes do Xingu is canonicalized to "Brasil Novo".
 */
export const getRouteCity = (
  route?: (RouteCover & { city?: string | null; slug?: string | null }) | null
): string => {
  if (!route) return '';
  if (
    isRaizesXinguRoute(route) ||
    route.slug === 'rota-raizes-do-xingu' ||
    route.slug === 'rota-sitio-raizes-do-xingu'
  ) {
    return 'Brasil Novo';
  }
  return route.city ?? '';
};

/**
 * Standardizes the display name of tourist regions across selector modals and headers:
 * - "Região de Altamira / Xingu" -> "Região do Xingu (Altamira)"
 * - "Santarém e Belterra" / "Santarém / Belterra" -> "Região do Tapajós (Santarém)"
 */
export const getRegionDisplayName = (
  region?: { id?: string | null; slug?: string | null; name?: string | null } | null
): string => {
  if (!region) return '';
  if (
    region.slug === 'altamira-xingu' ||
    region.id === 'a17a314a-0000-4000-8000-000000000001' ||
    region.id === 'reg-altamira-xingu' ||
    region.name === 'Região de Altamira / Xingu' ||
    region.name === 'Altamira / Rio Xingu' ||
    region.name?.includes('Altamira') ||
    region.name?.includes('Xingu')
  ) {
    return 'Região do Xingu (Altamira)';
  }
  if (
    region.slug === 'santarem-belterra' ||
    region.id === 'reg-santarem-belterra' ||
    region.name === 'Santarém e Belterra' ||
    region.name === 'Santarém / Belterra' ||
    region.name?.includes('Santarém') ||
    region.name?.includes('Santarem') ||
    region.name?.includes('Tapajós') ||
    region.name?.includes('Tapajos') ||
    region.name?.includes('Belterra')
  ) {
    return 'Região do Tapajós (Santarém)';
  }
  return region.name ?? '';
};


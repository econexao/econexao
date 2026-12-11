import React from 'react';
import { Link } from 'expo-router';
import { Text, TouchableOpacity } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import type { RouteDetail } from '../../api/types';
import { RouteGallery } from './RouteGallery';
import * as galleryImages from './routeCoverImage';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('expo-router', () => ({ Link: 'Link' }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: require('react-native').View,
}));
jest.mock('../../hooks/useReducedMotion', () => ({ useReducedMotion: () => true }));

const route = { id: 'fixture', slug: 'rota-fixture' } as RouteDetail;
const original = 'https://example.test/foto';
const license = 'https://creativecommons.org/licenses/by/2.0/';

it.each([
  { aiEdited: false, showsNotice: false },
  { aiEdited: undefined, showsNotice: false },
  { aiEdited: true, showsNotice: true },
])('uses explicit editing metadata $aiEdited without changing the photo credits', ({
  aiEdited,
  showsNotice,
}) => {
  const resolve = jest.spyOn(galleryImages, 'getRouteGalleryImages').mockReturnValue([
    {
      key: 'fixture-photo',
      source: 1,
      alt: 'Foto de teste',
      aiEdited,
      credit: {
        author: 'Autoria de teste',
        url: original,
        license: 'CC BY 2.0',
        licenseUrl: license,
      },
    },
  ]);
  let tree!: renderer.ReactTestRenderer;
  try {
    act(() => {
      tree = renderer.create(<RouteGallery route={route} />);
    });
    const open = tree.root.findAllByType(TouchableOpacity).find(
      (button) => button.props.accessibilityLabel === 'Ampliar foto 1 de 1: Foto de teste',
    );
    expect(open).toBeDefined();
    act(() => open!.props.onPress());

    expect(tree.root.findAllByType(Link).map((link) => [link.props.href, link.props.children])).toEqual([
      [original, ['Foto de ', 'Autoria de teste']],
      [license, 'CC BY 2.0'],
    ]);
    const notices = tree.root.findAllByType(Text).filter(
      (text) => text.props.children === 'Edição por IA',
    );
    expect(notices).toHaveLength(showsNotice ? 1 : 0);
  } finally {
    if (tree) act(() => tree.unmount());
    resolve.mockRestore();
  }
});

it('shows the source title, license and editing notes for all three João Fona complements', () => {
  const url = 'https://example.test/fona-cover.webp';
  const coverSource = 'https://amazoniareal.com.br/vida-e-morte-de-uma-baleia-minke-no-rio-tapajos/';
  const coverLicense = 'https://creativecommons.org/licenses/by/4.0/';
  const coverNote = 'Edição por IA para reenquadramento e cor. Registro de novembro de 2017.';
  const fona = {
    ...route,
    slug: 'rota-centro-historico-joao-fona',
    cover_image_url: url,
    gallery: [{
      url,
      alt_text: 'Esqueleto de baleia-minke exposto no João Fona em novembro de 2017.',
      license_code: 'CC-BY-4.0',
      credit: ['Fábio Zuker / Amazônia Real', coverSource, coverNote, coverLicense].join('\n'),
    }],
  } as RouteDetail;
  const originals = [
    {
      title: 'Perspectiva do rio',
      author: 'Wellington-stm',
      source: 'https://commons.wikimedia.org/wiki/File:Perspectiva_do_rio_%2840976603590%29.jpg',
      label: 'CC BY 2.0',
      license,
      notice: 'Recorte quadrado e redução de 4% na saturação. Edição sem IA generativa.',
    },
    {
      title: 'Solar dos Brancos',
      author: 'Aerea100',
      source: 'https://commons.wikimedia.org/wiki/File:Solar_dos_Brancos.jpg',
      label: 'CC BY-SA 4.0',
      license: 'https://creativecommons.org/licenses/by-sa/4.0/',
      notice: 'Recorte quadrado e aumento de 3% na saturação. Edição sem IA generativa. A adaptação permanece sob CC BY-SA 4.0.',
    },
    {
      title: 'Praça da Matriz',
      author: 'Wellington-stm',
      source: 'https://commons.wikimedia.org/wiki/File:Praça_da_Matriz_%2836245255806%29.jpg',
      label: 'CC BY 2.0',
      license,
      notice: 'Recorte quadrado e aumento de 2,5% no brilho. Edição sem IA generativa.',
    },
  ];
  let tree!: renderer.ReactTestRenderer;
  try {
    act(() => {
      tree = renderer.create(<RouteGallery route={fona} />);
    });
    const openCover = tree.root.findAllByType(TouchableOpacity).find(
      button => button.props.accessibilityLabel?.startsWith('Ampliar foto 1 de 4:'),
    );
    expect(openCover).toBeDefined();
    act(() => openCover!.props.onPress());
    expect(tree.root.findAllByType(Link).map(link => [link.props.href, link.props.children])).toEqual([
      [coverSource, ['Foto de ', 'Fábio Zuker / Amazônia Real']],
      [coverLicense, 'CC BY 4.0'],
    ]);
    expect(tree.root.findAllByType(Text).map(node => node.props.children)).toContain(coverNote);

    for (const [index, originalPhoto] of originals.entries()) {
      const open = tree.root.findAllByType(TouchableOpacity).find(
        button => button.props.accessibilityLabel?.startsWith(`Ampliar foto ${index + 2} de 4:`),
      );
      expect(open).toBeDefined();
      act(() => open!.props.onPress());

      expect(tree.root.findAllByType(Link).map(link => [link.props.href, link.props.children])).toEqual([
        [originalPhoto.source, [`${originalPhoto.title} · Foto de `, originalPhoto.author]],
        [originalPhoto.license, originalPhoto.label],
      ]);
      const visibleTexts = tree.root.findAllByType(Text).map(node => node.props.children);
      expect(visibleTexts).toContain(originalPhoto.notice);
      expect(visibleTexts).not.toContain('Edição por IA');
    }
  } finally {
    if (tree) act(() => tree.unmount());
  }
});

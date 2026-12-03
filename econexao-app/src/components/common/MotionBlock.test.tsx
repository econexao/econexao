import React from 'react';
import { Text, Animated } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { MotionBlock } from './MotionBlock';
import * as useReducedMotionModule from '../../hooks/useReducedMotion';

describe('MotionBlock Component (ECO-2701)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('keeps a delayed hidden block non-interactive and exposes it with reduced motion', () => {
    const preference = jest.spyOn(useReducedMotionModule, 'useReducedMotion').mockReturnValue(false);
    let tree: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(<MotionBlock startHidden delayMs={500}><Text>Rota</Text></MotionBlock>); });
    expect(tree!.root.findByType(Animated.View).props.pointerEvents).toBe('none');
    expect(tree!.root.findByType(Animated.View).props.accessibilityElementsHidden).toBe(true);
    preference.mockReturnValue(true);
    act(() => { tree!.update(<MotionBlock startHidden delayMs={500}><Text>Rota</Text></MotionBlock>); });
    expect(tree!.root.findByType(Animated.View).props.pointerEvents).toBe('auto');
    expect(tree!.root.findByType(Animated.View).props.accessibilityElementsHidden).toBe(false);
    act(() => tree!.unmount());
    preference.mockRestore();
  });

  it('renders children smoothly with entrance animation structure', () => {
    jest.spyOn(useReducedMotionModule, 'useReducedMotion').mockReturnValue(false);

    let tree: any;
    act(() => {
      tree = renderer.create(
        <MotionBlock>
          <Text>Block Content</Text>
        </MotionBlock>
      );
    });

    const root = tree.root;
    const text = root.findByType(Text);
    expect(text.props.children).toBe('Block Content');
  });

  it('renders immediate final opacity: 1 and translateY: 0 in reduced motion', () => {
    jest.spyOn(useReducedMotionModule, 'useReducedMotion').mockReturnValue(true);

    let tree: any;
    act(() => {
      tree = renderer.create(
        <MotionBlock>
          <Text>Static Content</Text>
        </MotionBlock>
      );
    });

    const animatedView = tree.root.findByType(Animated.View);
    expect(animatedView.props.style).toEqual([
      undefined,
      { opacity: 1, transform: [{ translateY: 0 }] },
    ]);
  });

  it('cleans up timeout and active animations on unmount', () => {
    jest.spyOn(useReducedMotionModule, 'useReducedMotion').mockReturnValue(false);

    let tree: any;
    act(() => {
      tree = renderer.create(
        <MotionBlock staggerIndex={2}>
          <Text>Staggered Content</Text>
        </MotionBlock>
      );
    });

    act(() => {
      tree.unmount();
    });
    // Sem erros ou memory leaks
  });
});

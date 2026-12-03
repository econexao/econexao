import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export function ButtonSheen() {
  const reducedMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (reducedMotion || !width) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.delay(3500),
      Animated.timing(progress, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(progress, { toValue: 0, duration: 0, useNativeDriver: Platform.OS !== 'web' }),
    ]));
    animation.start();
    return () => { animation.stop(); progress.setValue(0); };
  }, [progress, reducedMotion, width]);
  return (
    <View pointerEvents="none" accessible={false} style={styles.clip} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {!reducedMotion && width > 0 && (
        <Animated.View style={[styles.reflection, { transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-100, width + 100] }) }, { skewX: '-18deg' }] }]}>
          <LinearGradient colors={['transparent', 'rgba(255,255,255,0.16)', 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  clip: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', borderRadius: 999 },
  reflection: { position: 'absolute', width: 95, top: 0, bottom: 0 },
});

import { useEffect, useState } from 'react';
import { Animated, AccessibilityInfo, Platform } from 'react-native';
import { Image } from 'expo-image';

// Sample a lit sphere on a staggered lattice. Bundle one path per intensity,
// not a tree of native views per particle.
function grains() {
  const layers = Array.from({ length: 8 }, () => '');
  for (let y = -48; y <= 48; y += 2) {
    for (let x = -48 + Math.abs(y % 4) / 2; x <= 48; x += 2) {
      const r = (x * x + y * y) / 1600;
      if (r > 1 && ((x * 97 + y * 61) % 11 || r > 1.4)) continue;
      const z = Math.sqrt(Math.max(0, 1 - r));
      const light = r > 1 ? 2 : Math.round(3.1 + 3.8 * z - 0.09 * y - 0.05 * x);
      const level = Math.max(0, Math.min(7, light));
      layers[level] += 'M' + x + ' ' + y + 'h.01';
    }
  }
  const paths = layers
    .map(
      (d, i) =>
        '<path stroke="#a8d4ec" opacity="' +
        (0.2 + i * 0.11) +
        '" stroke-width="' +
        (0.75 + i * 0.18) +
        '" d="' +
        d +
        '"/>',
    )
    .join('');
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="-50 -50 100 100" stroke-linecap="round"><circle r="40" fill="#11191f"/>' +
    paths +
    '</svg>';
  return 'data:image/svg+xml;base64,' + btoa(svg);
}
const source = { uri: grains() };
export function Orb({ size = 64 }: { size?: number }) {
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (size < 48) return;
    let active = true;
    const stop = () => {
      scale.stopAnimation();
      scale.setValue(1);
    };
    function animate(reduced: boolean) {
      if (!active) return;
      stop();
      if (reduced) return;
      const step = (toValue: number) =>
        Animated.timing(scale, {
          toValue,
          duration: 1800,
          useNativeDriver: Platform.OS !== 'web',
          isInteraction: false,
        });
      Animated.loop(Animated.sequence([step(1.045), step(1)])).start();
    }
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', animate);
    void AccessibilityInfo.isReduceMotionEnabled().then(animate).catch(stop);
    return () => {
      active = false;
      sub.remove();
      stop();
    };
  }, [size, scale]);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ transform: [{ scale }] }}
    >
      <Image source={source} style={{ width: size, height: size }} />
    </Animated.View>
  );
}

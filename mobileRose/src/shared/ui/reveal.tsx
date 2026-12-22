import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Platform } from 'react-native';

export function Reveal({ children }: { children: ReactNode }) {
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let live = true;
    const stop = () => {
      opacity.stopAnimation();
      opacity.setValue(1);
    };
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', stop);
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!live || reduced) return;
        opacity.setValue(0.65);
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      })
      .catch(stop);
    return () => {
      live = false;
      sub.remove();
      stop();
    };
  }, [opacity]);
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
}

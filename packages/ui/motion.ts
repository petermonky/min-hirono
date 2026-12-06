import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Animated,
  Easing,
  nativeDriver,
  reducedMotion,
  subscribeMotion,
} from "./primitives";

export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, reducedMotion, () => true);
}

export const museumEase = Easing.bezier(0.2, 0, 0, 1);
export function useTransition(
  target: number,
  duration: number,
  easing = museumEase,
) {
  const [value] = useState(() => new Animated.Value(target));
  const previous = useRef(target);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    if (!reduced && previous.current === target) return;
    previous.current = target;
    if (reduced) {
      value.setValue(target);
      return;
    }
    const animation = Animated.timing(value, {
      toValue: target,
      duration,
      easing,
      useNativeDriver: nativeDriver,
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [value, target, duration, reduced, easing]);
  return value;
}

import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { reducedMotion } from "./motion-preference.native";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
type Props = Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
};

export function TapScale({
  style,
  onPress,
  onPressIn,
  onPressMove,
  onPressOut,
  ...props
}: Props) {
  const [scale] = useState(() => new Animated.Value(1));
  const origin = useRef<{ x: number; y: number } | null>(null);
  const dragged = useRef(false);
  useEffect(() => () => scale.stopAnimation(), [scale]);
  const pressed = useRef(false);
  function setPressed(down: boolean) {
    if (pressed.current === down) return;
    pressed.current = down;
    if (reducedMotion()) {
      scale.setValue(1);
      return;
    }
    Animated.timing(scale, {
      toValue: down ? 0.96 : 1,
      duration: down ? 80 : 150,
      useNativeDriver: true,
      isInteraction: false,
    }).start();
  }
  return (
    <AnimatedPressable
      {...props}
      style={[style, { transform: [{ scale }] }]}
      onPressIn={(e) => {
        origin.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        dragged.current = false;
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressMove={(e: GestureResponderEvent) => {
        const start = origin.current;
        if (
          start &&
          Math.hypot(
            e.nativeEvent.pageX - start.x,
            e.nativeEvent.pageY - start.y,
          ) > 10
        ) {
          dragged.current = true;
          setPressed(false);
        }
        onPressMove?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      onPress={(e) => {
        // Pressability can defer onPressOut for short taps.
        setPressed(false);
        origin.current = null;
        if (!dragged.current) onPress?.(e);
        dragged.current = false;
      }}
    />
  );
}

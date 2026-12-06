import { useMemo, useState, type ReactNode } from "react";
import Reanimated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { panelMotion } from "@hirono/ui/panel-motion";
import { useReducedMotion } from "@hirono/ui/motion";

type Props = {
  open: boolean;
  gap: number;
  children: () => ReactNode;
  premeasure?: boolean;
};
export function SlidePanel(props: Props) {
  const prepare = props.open || !!props.premeasure;
  const [visited, setVisited] = useState(prepare);
  if (prepare && !visited) setVisited(true);
  return visited || prepare ? <MeasuredPanel {...props} /> : null;
}

function MeasuredPanel({ open, gap, children }: Props) {
  const content = useMemo(() => children(), [children]);
  const contentHeight = useSharedValue(0);
  const reduced = useReducedMotion();
  const reveal = useDerivedValue(() => {
    const target = open && contentHeight.value > 0 ? 1 : 0;
    return reduced
      ? target
      : withTiming(target, {
          duration: panelMotion.duration,
          easing: Easing.bezier(...panelMotion.curve),
        });
  });
  const fade = useAnimatedStyle(() => ({
    opacity: reduced
      ? Number(open)
      : withTiming(Number(open && contentHeight.value > 0), {
          duration: panelMotion.fadeDuration,
          easing: Easing.bezier(...panelMotion.curve),
        }),
  }));

  // Grow one layout dimension. Moving the inner content reproduces the web margin.
  const clip = useAnimatedStyle(() => ({
    height: (contentHeight.value + gap) * reveal.value,
  }));
  const position = useAnimatedStyle(() => ({
    transform: [{ translateY: gap * reveal.value }],
  }));
  return (
    <Reanimated.View
      pointerEvents={open ? "auto" : "none"}
      importantForAccessibility={open ? "auto" : "no-hide-descendants"}
      style={[{ overflow: "hidden" }, clip, fade]}
    >
      <Reanimated.View
        onLayout={(event) => {
          contentHeight.set(event.nativeEvent.layout.height);
        }}
        style={[{ position: "absolute", top: 0, left: 0, right: 0 }, position]}
      >
        {content}
      </Reanimated.View>
    </Reanimated.View>
  );
}

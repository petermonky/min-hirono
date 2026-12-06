import type { ComponentType, ReactNode } from "react";
// @ts-expect-error react-native-web ships without declarations
import * as web from "react-native-web";

// Keep native globals out of Next's DOM type environment.
type CommonProps = {
  children?: ReactNode;
  style?: Record<string, string | number>;
};
export const View: ComponentType<CommonProps> = web.View;
export const Text: ComponentType<CommonProps & { numberOfLines?: number }> =
  web.Text;
export const Pressable: ComponentType<
  CommonProps & {
    accessibilityRole: string;
    accessibilityLabel: string;
    accessibilityState: { selected: boolean; busy?: boolean };
    disabled?: boolean;
    onPress?: () => void;
  }
> = web.Pressable;

export const Animated = web.Animated;
export const Easing = web.Easing;
export const Image = web.Image;
export const nativeDriver = false;
export function subscribeMotion(listener: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
export function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

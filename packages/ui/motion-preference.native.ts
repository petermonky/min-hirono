import { AccessibilityInfo } from "react-native";
let reduced = true;
const listeners = new Set<() => void>();
function update(value: boolean) {
  reduced = value;
  for (const listener of listeners) listener();
}
AccessibilityInfo.addEventListener("reduceMotionChanged", update);
void AccessibilityInfo.isReduceMotionEnabled().then(update);
export function reducedMotion() {
  return reduced;
}
export function subscribeMotion(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

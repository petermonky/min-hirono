import { useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { TapScale } from "@hirono/ui/TapScale.native";
import { museumEase, useReducedMotion } from "@hirono/ui/motion";
import { Icon, Text, styles } from "./controls";

type Close = (afterClose?: () => void) => void;

export function AppModal({ title, onDismiss, cancelable = true, children }: {
  title: string;
  onDismiss: () => void;
  cancelable?: boolean;
  children: (close: Close) => ReactNode;
}) {
  const reduced = useReducedMotion();
  const closing = useRef(false);
  const [panel] = useState(() => new Animated.Value(0));
  const [backdrop] = useState(() => new Animated.Value(0));
  function animate(open: boolean, done?: () => void) {
    const timing = { toValue: Number(open), duration: reduced ? 0 : open ? 100 : 90, useNativeDriver: true };
    const easeIn = Easing.bezier(0.42, 0, 1, 1);
    Animated.parallel([
      Animated.timing(panel, { ...timing, easing: open ? museumEase : easeIn }),
      Animated.timing(backdrop, { ...timing, easing: open ? Easing.bezier(0, 0, 0.58, 1) : easeIn }),
    ]).start(({ finished }) => { if (finished) done?.(); });
  }
  const close: Close = afterClose => {
    if (closing.current) return;
    closing.current = true;
    animate(false, () => { onDismiss(); afterClose?.(); });
  };
  const cancel = () => { if (cancelable) close(); };
  return (
    <Modal transparent animationType="none" onShow={() => { if (!closing.current) animate(true); }} onRequestClose={cancel}>
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 20 }}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.58)", opacity: backdrop }]} />
        {cancelable && <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={cancel} />}
        <Animated.View accessibilityViewIsModal style={{
          width: "100%", maxWidth: 520, maxHeight: "95%", backgroundColor: "white", borderWidth: 1,
          opacity: panel, transform: [
            { translateY: panel.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) },
            { scale: panel.interpolate({ inputRange: [0, 1], outputRange: [0.99, 1] }) },
          ],
        }}>
          <View style={[styles.spread, styles.line, { paddingHorizontal: 24, paddingVertical: 16 }]}>
            <Text accessibilityRole="header" style={[styles.title, { flex: 1 }]}>{title}</Text>
            {cancelable && <TapScale accessibilityRole="button" accessibilityLabel={`Close ${title}`} onPress={cancel} style={{ padding: 12 }}>
              <Icon name="x" size={20} />
            </TapScale>}
          </View>
          {/* eslint-disable-next-line react-hooks/refs -- Children attach the close callback to event handlers. */}
          <ScrollView contentContainerStyle={{ paddingHorizontal: 24 }}>{children(close)}</ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

import { useSyncExternalStore } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useReducedMotion } from "@hirono/ui/motion";
import { currentAlert, dismissAlert, subscribeAlerts } from "./app-alert";
import { Button, Text, styles } from "./controls";

export function AlertModal() {
  const notice = useSyncExternalStore(subscribeAlerts, currentAlert);
  const reduced = useReducedMotion();
  if (!notice) return null;
  const cancel = () => { if (notice.cancelable) dismissAlert(notice); };
  return (
    <Modal transparent animationType={reduced ? "none" : "fade"} onRequestClose={cancel}>
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", padding: 20, backgroundColor: "rgba(0,0,0,0.58)" }}>
        {notice.cancelable && <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={cancel} />}
        <View accessibilityViewIsModal style={{ width: "100%", maxWidth: 440, maxHeight: "95%", borderWidth: 1, backgroundColor: "white" }}>
          <ScrollView contentContainerStyle={{ padding: 24 }}>
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{notice.title}</Text>
            <Text style={{ marginTop: 16, color: "#666", fontSize: 14, lineHeight: 20 }}>{notice.message}</Text>
            <View style={[styles.row, { marginTop: 32 }]}>
              {notice.actions.map(action => (
                <View key={action.text} style={{ flex: 1 }}>
                  <Button label={action.text} onPress={() => dismissAlert(notice, action)} />
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

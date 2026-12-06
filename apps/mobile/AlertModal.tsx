import { useSyncExternalStore } from "react";
import { View } from "react-native";
import { AppModal } from "./AppModal";
import { currentAlert, dismissAlert, subscribeAlerts } from "./app-alert";
import { Button, Text, styles } from "./controls";

export function AlertModal() {
  const notice = useSyncExternalStore(subscribeAlerts, currentAlert);
  if (!notice) return null;
  return (
    <AppModal key={notice.id} title={notice.title} cancelable={notice.cancelable} onDismiss={() => dismissAlert(notice)}>
      {close => <View style={{ paddingVertical: 24 }}>
            <Text style={{ color: "#666", fontSize: 14, lineHeight: 20 }}>{notice.message}</Text>
            <View style={[styles.row, { marginTop: 32 }]}>
              {notice.actions.map(action => (
                <View key={action.text} style={{ flex: 1 }}>
                  <Button label={action.text} onPress={() => close(action.onPress)} />
                </View>
              ))}
            </View>
      </View>}
    </AppModal>
  );
}

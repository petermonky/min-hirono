import { useEffect } from "react";
import { Alert, AppState, Linking } from "react-native";
import config from "./app.json";
import { availableUpdate, latestReleaseApi } from "./release-update";

export function useReleaseUpdate() {
  useEffect(() => {
    let active = true;
    let lastCheck = 0;
    let prompted = "";
    let pending: AbortController | undefined;
    async function check() {
      if (pending || Date.now() - lastCheck < 15 * 60_000) return;
      lastCheck = Date.now();
      pending = new AbortController();
      const timeout = setTimeout(() => pending?.abort(), 10_000);
      try {
        const response = await fetch(latestReleaseApi, { signal: pending.signal });
        if (!response.ok) return;
        const update = availableUpdate(config.expo.version, await response.json());
        if (!active || !update || update.version === prompted) return;
        if (AppState.currentState !== "active") {
          lastCheck = 0;
          return;
        }
        prompted = update.version;
        Alert.alert("Update available", `Version ${update.version} of your hirono is ready to download.`, [
          { text: "Later", style: "cancel" },
          { text: "Download", onPress: () => {
            Linking.openURL(update.url).catch(() => Alert.alert("Couldn’t open download", "You can download the APK from the website’s account drawer."));
          } },
        ], { cancelable: true });
      } catch {
        // Offline or unavailable release checks should never interrupt the collection.
      } finally {
        clearTimeout(timeout);
        pending = undefined;
      }
    }
    void check();
    const subscription = AppState.addEventListener("change", state => {
      if (state === "active") void check();
    });
    return () => {
      active = false;
      pending?.abort();
      subscription.remove();
    };
  }, []);
}

import { showAlert } from "./app-alert";
import { useEffect } from "react";
import { AppState, Linking } from "react-native";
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
        showAlert("Update available", `Version ${update.version} of your hirono is ready to download.`, [
          { text: "Later" },
          { text: "Download", onPress: () => {
            Linking.openURL(update.url).catch(() => showAlert("Couldn’t open download", "Download the APK from the latest release on GitHub."));
          } },
        ], true);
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

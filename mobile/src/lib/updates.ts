import { useEffect } from "react";
import { AppState } from "react-native";
import * as Updates from "expo-updates";

/**
 * Over-the-air updates (EAS Update): a JS/asset release published with `eas update` reaches installed apps
 * without the App Store or Google Play. The app checks on launch (app.json: checkAutomatically ON_LOAD) and
 * also whenever it returns to the foreground; a downloaded update applies on the next cold start, so an
 * order in progress is never interrupted.
 */
export function useOverTheAirUpdates() {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    let busy = false;
    const check = async () => {
      if (busy) return;
      busy = true;
      try {
        const result = await Updates.checkForUpdateAsync();
        if (result.isAvailable) await Updates.fetchUpdateAsync();
      } catch { /* offline or no update server: try again next time */ }
      busy = false;
    };
    const subscription = AppState.addEventListener("change", state => { if (state === "active") check(); });
    return () => subscription.remove();
  }, []);
}

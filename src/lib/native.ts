/**
 * Thin detection layer for native-only capabilities (Apple Health, true
 * background GPS tracking) that only exist once this app is wrapped in the
 * Capacitor iOS shell — a browser can never do these regardless of OS.
 *
 * NOT YET WIRED to an actual HealthKit or background-geolocation plugin.
 * Picking and testing a specific native plugin (e.g. a HealthKit bridge)
 * requires an Xcode build to verify — something this environment can't do.
 * Once you have Xcode running the `ios/` project, the next step is:
 *   1. `npm install @capacitor-community/background-geolocation` (or similar)
 *      and a HealthKit plugin of your choice, then `npm run cap:sync`
 *   2. Replace the stub bodies below with real plugin calls
 *   3. Add the matching entries to ios/App/App/Info.plist (usage
 *      descriptions) and enable the HealthKit + Background Modes
 *      capabilities in Xcode's "Signing & Capabilities" tab
 */

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  // Capacitor injects this global once the native runtime is present.
  return Boolean((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
}

export async function syncAppleHealth(): Promise<{ ok: boolean; message: string }> {
  if (!isNativeApp()) {
    return { ok: false, message: "Apple Health is only available in the iOS app, not the browser." };
  }
  return { ok: false, message: "Apple Health sync isn't wired up yet — see the note at the top of src/lib/native.ts." };
}

export async function startBackgroundRunTracking(): Promise<{ ok: boolean; message: string }> {
  if (!isNativeApp()) {
    return { ok: false, message: "Background tracking needs the iOS app — in the browser, keep this tab open instead." };
  }
  return { ok: false, message: "Background GPS isn't wired up yet — see the note at the top of src/lib/native.ts." };
}

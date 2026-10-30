// App configuration: the only place that knows where things live.
// Where the app finds the HoneyFinder API.
// __DEV__ is true in development builds (npx expo run:android) and false in release builds.

// 10.0.2.2 is the Android emulator's built-in alias for your PC's localhost, so the emulator can reach the API running on your PC.
// (A physical phone would need your PC's Wi-Fi IP address instead.)

export const API_URL = __DEV__
  ? "http://10.0.2.2:3002"
  : "https://bender.cs.csubak.edu/bsaints-26/api";

// Map tiles. Swapping providers (MapTiler, self-hosted, etc.) is a change to this one line.
export const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";

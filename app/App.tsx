// HoneyFinder map screen

// Native Android port of the MapLibre + OpenFreeMap web demo from my first spike.
// What changed from the web version:
//   * Pins come from the HoneyFinder API (PostgreSQL), not a hardcoded array. Users don't place pins.
//   * ZIP lookup and distance filtering happen on the server, not on the device (no Nominatim, no haversine here).

// This file is only UI: all network calls live in src/api.ts.
// NOTE: this is React Native code. It runs on Android through `npx expo run:android`; it can't be previewed in a web browser.

import { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, Pressable, FlatList, StyleSheet, Alert } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Map, Camera, GeoJSONSource, Layer, type CameraRef } from "@maplibre/maplibre-react-native";

import { MAP_STYLE } from "./src/config";
import { fetchSellers, fetchSellersNear, type Seller, type NearbySeller } from "./src/api";

const BAKERSFIELD: [number, number] = [-119.02, 35.37]; // MapLibre uses [lng, lat] order
const RADII = [5, 10, 25, 50]; // miles

export default function App() {
  const camera = useRef<CameraRef>(null);

  const [allSellers, setAllSellers] = useState<Seller[]>([]);
  const [results, setResults] = useState<NearbySeller[] | null>(null); // null = no active search
  const [zip, setZip] = useState("");
  const [radius, setRadius] = useState(10);
  const [status, setStatus] = useState("Loading sellers…");
  const [busy, setBusy] = useState(false);

  // Pins on the map: search results if a search is active, otherwise everyone.
  const pins: Seller[] = results ?? allSellers;

  // Pins are drawn by the map renderer itself (a GeoJSON source + circle layer), not as separate Android views. That keeps them clipped to the map area, and it scales to hundreds of sellers (clustering is possible later).
  const pinData: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: pins.map((s) => ({
      type: "Feature",
      id: s.id,
      geometry: { type: "Point", coordinates: [s.lng, s.lat] },
      properties: { name: s.name, zip: s.zip },
    })),
  };

  // Load every active seller once, when the screen opens (maybe change this later when there are a ton)
  useEffect(() => {
    loadAllSellers();
  }, []);

  async function loadAllSellers() {
    try {
      const sellers = await fetchSellers();
      setAllSellers(sellers);
      setStatus(`Showing all ${sellers.length} sellers`);
    } catch (err) {
      setStatus((err as Error).message);
    }
  }

  async function search() {
    // Quick check for instant feedback. The server validates again; the server's check is the one that actually protects the data.
    if (!/^\d{5}$/.test(zip)) {
      setStatus("Enter a 5-digit ZIP code");
      return;
    }

    setBusy(true);
    setStatus("Searching…");
    try {
      const result = await fetchSellersNear(zip, radius);
      setResults(result.sellers);
      setStatus(`${result.sellers.length} seller(s) within ${radius} mi of ${zip}`);
      camera.current?.flyTo({
        center: [result.center.lng, result.center.lat],
        zoom: radius > 25 ? 8 : 10,
        duration: 1000,
      });
    } catch (err) {
      setStatus((err as Error).message); // e.g. "ZIP 99999 is not in the ZIP table yet"
    } finally {
      setBusy(false);
    }
  }

  function clearSearch() {
    setResults(null);
    camera.current?.flyTo({ center: BAKERSFIELD, zoom: 9, duration: 1000 });
    // Re-fetch instead of reusing the old list, so the map reflects the database right now (and retries if the first load failed).
    setStatus("Loading sellers…");
    loadAllSellers();
  }

  function focusSeller(s: Seller) {
    camera.current?.flyTo({ center: [s.lng, s.lat], zoom: 12, duration: 1000 });
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />

        <Map style={styles.map} mapStyle={MAP_STYLE}>
          <Camera ref={camera} initialViewState={{ center: BAKERSFIELD, zoom: 9 }} />
          <GeoJSONSource
            id="sellers"
            data={pinData}
            onPress={(e) => {
              const props = e.nativeEvent.features[0]?.properties;
              if (props) Alert.alert(props.name, `ZIP ${props.zip}`);
            }}
          >
            <Layer
              id="seller-pins"
              type="circle"
              paint={{
                "circle-radius": 8,
                "circle-color": "#e0a000",
                "circle-stroke-width": 2,
                "circle-stroke-color": "#ffffff",
              }}
            />
          </GeoJSONSource>
        </Map>

        <View style={styles.panel}>
          <View style={styles.row}>
            <TextInput
              style={styles.input}
              placeholder="ZIP code, e.g. 93301"
              keyboardType="number-pad"
              maxLength={5}
              value={zip}
              onChangeText={setZip}
              onSubmitEditing={search}
            />
            <Pressable style={styles.button} onPress={search} disabled={busy}>
              <Text>{busy ? "…" : "Search"}</Text>
            </Pressable>
            <Pressable style={styles.button} onPress={clearSearch}>
              <Text>Clear</Text>
            </Pressable>
          </View>

          <View style={styles.row}>
            {RADII.map((r) => (
              <Pressable
                key={r}
                style={[styles.chip, r === radius && styles.chipSelected]}
                onPress={() => setRadius(r)}
                accessibilityRole="button"
                accessibilityState={{ selected: r === radius }}
              >
                <Text>{r} mi</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.status}>{status}</Text>

          {/* Results list, nearest first; tap a row to fly to that seller. */}
          <FlatList
            data={results ?? []}
            keyExtractor={(s) => String(s.id)}
            renderItem={({ item }) => (
              <Pressable onPress={() => focusSeller(item)}>
                <Text style={styles.item}>
                  {item.name} ({item.miles} mi)
                </Text>
              </Pressable>
            )}
          />
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// The styling is deliberately plain for now, this is just for the spike, later on we can make it look pretty.
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  map: { flex: 3 },
  panel: { flex: 2, padding: 12, borderTopWidth: 1, borderColor: "#ccc" },
  row: { flexDirection: "row", gap: 8, marginBottom: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: "#999", paddingHorizontal: 8 },
  button: { borderWidth: 1, borderColor: "#999", paddingHorizontal: 12, justifyContent: "center" },
  chip: { borderWidth: 1, borderColor: "#999", paddingHorizontal: 10, paddingVertical: 4 },
  chipSelected: { backgroundColor: "#ddd" },
  status: { color: "#555", marginBottom: 6 },
  item: { paddingVertical: 6 },
});
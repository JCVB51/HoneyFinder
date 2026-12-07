// Discover: ZIP/radius search with MapLibre map + list. Built on the original map spike.

import { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Map, Camera, GeoJSONSource, Layer, type CameraRef } from "@maplibre/maplibre-react-native";

import { MAP_STYLE } from "../config";
import {
  fetchSellers,
  fetchSellersNear,
  type NearbySeller,
  type Seller,
} from "../api";
import { colors, radii, spacing, touchMin, typography } from "../theme";

const BAKERSFIELD: [number, number] = [-119.02, 35.37];
const RADII = [5, 10, 25, 50];

type ViewMode = "map" | "list" | "split";

export default function DiscoverScreen() {
  const camera = useRef<CameraRef>(null);

  const [allSellers, setAllSellers] = useState<Seller[]>([]);
  const [results, setResults] = useState<NearbySeller[] | null>(null);
  const [zip, setZip] = useState("");
  const [radius, setRadius] = useState(10);
  const [status, setStatus] = useState("Loading sellers…");
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [sellersReloadKey, setSellersReloadKey] = useState(0);

  const pins: Seller[] = results ?? allSellers;
  const listData: (Seller | NearbySeller)[] = results ?? allSellers;

  const pinData: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: pins.map((s) => ({
      type: "Feature",
      id: s.id,
      geometry: { type: "Point", coordinates: [s.lng, s.lat] },
      properties: {
        id: s.id,
        name: s.name,
        zip: s.zip,
        selected: s.id === selectedId ? 1 : 0,
      },
    })),
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sellers = await fetchSellers();
        if (cancelled) return;
        setAllSellers(sellers);
        setLoadError(null);
        setStatus(
          sellers.length === 0
            ? "No public sellers yet"
            : `Showing all ${sellers.length} sellers`,
        );
      } catch (err) {
        if (cancelled) return;
        const message = (err as Error).message;
        setLoadError(message);
        setStatus(message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sellersReloadKey]);

  function reloadAllSellers() {
    setStatus("Loading sellers…");
    setLoadError(null);
    setSellersReloadKey((k) => k + 1);
  }

  async function search() {
    if (!/^\d{5}$/.test(zip)) {
      setStatus("Enter a 5-digit ZIP code");
      return;
    }

    setBusy(true);
    setLoadError(null);
    setStatus("Searching…");
    try {
      const result = await fetchSellersNear(zip, radius);
      setResults(result.sellers);
      setSelectedId(null);
      setStatus(
        result.sellers.length === 0
          ? `No sellers within ${radius} mi of ${zip}`
          : `${result.sellers.length} seller(s) within ${radius} mi of ${zip}`,
      );
      camera.current?.flyTo({
        center: [result.center.lng, result.center.lat],
        zoom: radius > 25 ? 8 : 10,
        duration: 1000,
      });
    } catch (err) {
      const message = (err as Error).message;
      setLoadError(message);
      setStatus(message);
    } finally {
      setBusy(false);
    }
  }

  function clearSearch() {
    setResults(null);
    setSelectedId(null);
    setZip("");
    camera.current?.flyTo({ center: BAKERSFIELD, zoom: 9, duration: 1000 });
    reloadAllSellers();
  }

  function focusSeller(s: Seller) {
    setSelectedId(s.id);
    camera.current?.flyTo({ center: [s.lng, s.lat], zoom: 12, duration: 800 });
  }

  function openSeller(s: Seller) {
    router.push({ pathname: "/sellers/[id]", params: { id: String(s.id) } });
  }

  const showMap = viewMode === "map" || viewMode === "split";
  const showList = viewMode === "list" || viewMode === "split";

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Image
          source={require("../../assets/brand/wordmark.png")}
          style={styles.wordmark}
          resizeMode="contain"
          accessibilityLabel="HoneyFinder"
        />
        <Text style={styles.tagline}>Find honey near you</Text>
      </View>

      <View style={styles.searchPanel}>
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            placeholder="ZIP code, e.g. 93301"
            placeholderTextColor={colors.textDim}
            keyboardType="number-pad"
            maxLength={5}
            value={zip}
            onChangeText={setZip}
            onSubmitEditing={search}
            accessibilityLabel="ZIP code"
            returnKeyType="search"
          />
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              (busy || pressed) && styles.primaryBtnPressed,
            ]}
            onPress={search}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Search sellers by ZIP"
          >
            <Text style={styles.primaryBtnText}>{busy ? "…" : "Search"}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.ghostBtn, pressed && styles.ghostBtnPressed]}
            onPress={clearSearch}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Text style={styles.ghostBtnText}>Clear</Text>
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
              accessibilityLabel={`${r} miles`}
            >
              <Text style={[styles.chipText, r === radius && styles.chipTextSelected]}>
                {r} mi
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.row}>
          {(["split", "map", "list"] as ViewMode[]).map((mode) => (
            <Pressable
              key={mode}
              style={[styles.modeChip, viewMode === mode && styles.modeChipSelected]}
              onPress={() => setViewMode(mode)}
              accessibilityRole="button"
              accessibilityState={{ selected: viewMode === mode }}
              accessibilityLabel={`${mode} view`}
            >
              <Text
                style={[styles.modeChipText, viewMode === mode && styles.modeChipTextSelected]}
              >
                {mode === "split" ? "Both" : mode === "map" ? "Map" : "List"}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text
          style={[styles.status, loadError ? styles.statusError : null]}
          accessibilityLiveRegion="polite"
        >
          {status}
        </Text>
      </View>

      {showMap ? (
        <View style={[styles.mapWrap, viewMode === "map" && styles.mapFlex]}>
          <Map style={styles.map} mapStyle={MAP_STYLE}>
            <Camera ref={camera} initialViewState={{ center: BAKERSFIELD, zoom: 9 }} />
            <GeoJSONSource
              id="sellers"
              data={pinData}
              onPress={(e) => {
                const props = e.nativeEvent.features[0]?.properties;
                if (!props?.id) return;
                const seller = pins.find((s) => s.id === Number(props.id));
                if (seller) {
                  focusSeller(seller);
                  openSeller(seller);
                }
              }}
            >
              <Layer
                id="seller-pins"
                type="circle"
                paint={{
                  "circle-radius": ["case", ["==", ["get", "selected"], 1], 11, 8],
                  "circle-color": [
                    "case",
                    ["==", ["get", "selected"], 1],
                    colors.mapPinActive,
                    colors.mapPin,
                  ],
                  "circle-stroke-width": 2,
                  "circle-stroke-color": colors.mapPinStroke,
                }}
              />
            </GeoJSONSource>
          </Map>
        </View>
      ) : null}

      {showList ? (
        <View style={[styles.listWrap, viewMode === "list" && styles.listFlex]}>
          {loadError && listData.length === 0 ? (
            <Pressable
              style={styles.retryBanner}
              onPress={results ? search : reloadAllSellers}
              accessibilityRole="button"
            >
              <Text style={styles.retryText}>Tap to retry</Text>
            </Pressable>
          ) : null}
          <FlatList
            data={listData}
            keyExtractor={(s) => String(s.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={
              listData.length === 0 ? styles.listEmpty : styles.listContent
            }
            ListEmptyComponent={
              <Text style={styles.emptyList}>
                {busy
                  ? "Searching…"
                  : results
                    ? "No sellers match this ZIP and radius."
                    : "No public sellers to show yet."}
              </Text>
            }
            renderItem={({ item }) => {
              const miles = "miles" in item ? item.miles : undefined;
              const selected = item.id === selectedId;
              return (
                <Pressable
                  style={({ pressed }) => [
                    styles.listItem,
                    selected && styles.listItemSelected,
                    pressed && styles.listItemPressed,
                  ]}
                  onPress={() => {
                    focusSeller(item);
                    openSeller(item);
                  }}
                  onLongPress={() => focusSeller(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name}, ZIP ${item.zip}`}
                  accessibilityHint="Opens seller profile"
                >
                  <View style={styles.listItemBody}>
                    <Text style={styles.listName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.listMeta}>
                      ZIP {item.zip}
                      {miles !== undefined ? ` · ${miles} mi` : ""}
                    </Text>
                  </View>
                  <Text style={styles.listChevron}>›</Text>
                </Pressable>
              );
            }}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.black,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.charcoal,
  },
  wordmark: {
    width: 180,
    height: 48,
  },
  tagline: {
    ...typography.body,
    color: colors.creamMuted,
    fontSize: 13,
  },
  searchPanel: {
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.charcoal,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    alignItems: "center",
  },
  input: {
    flex: 1,
    minWidth: 120,
    minHeight: touchMin,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sharp,
    paddingHorizontal: spacing.md,
    color: colors.text,
    backgroundColor: colors.panel,
    fontSize: 16,
  },
  primaryBtn: {
    minHeight: touchMin,
    minWidth: touchMin + 24,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.gold,
    borderRadius: radii.sharp,
  },
  primaryBtnPressed: {
    opacity: 0.85,
  },
  primaryBtnText: {
    color: colors.black,
    fontWeight: "700",
    fontSize: 15,
  },
  ghostBtn: {
    minHeight: touchMin,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sharp,
  },
  ghostBtnPressed: {
    backgroundColor: colors.panel,
  },
  ghostBtnText: {
    color: colors.creamMuted,
    fontWeight: "600",
  },
  chip: {
    minHeight: touchMin - 4,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.sharp,
  },
  chipSelected: {
    backgroundColor: colors.goldDim,
    borderColor: colors.gold,
  },
  chipText: {
    color: colors.creamMuted,
    fontWeight: "600",
  },
  chipTextSelected: {
    color: colors.cream,
  },
  modeChip: {
    minHeight: touchMin - 4,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sharp,
  },
  modeChipSelected: {
    borderColor: colors.magenta,
    backgroundColor: "rgba(224, 24, 122, 0.12)",
  },
  modeChipText: {
    color: colors.textDim,
    fontSize: 13,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  modeChipTextSelected: {
    color: colors.magenta,
  },
  status: {
    color: colors.creamMuted,
    fontSize: 13,
  },
  statusError: {
    color: colors.orange,
  },
  mapWrap: {
    flex: 3,
    minHeight: 180,
  },
  mapFlex: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  listWrap: {
    flex: 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.black,
    minHeight: 140,
  },
  listFlex: {
    flex: 1,
  },
  listContent: {
    paddingVertical: spacing.sm,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: "center",
    padding: spacing.xl,
  },
  emptyList: {
    color: colors.textDim,
    textAlign: "center",
    fontSize: 15,
    lineHeight: 22,
  },
  listItem: {
    minHeight: touchMin + 8,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  listItemSelected: {
    backgroundColor: colors.panel,
    borderLeftWidth: 3,
    borderLeftColor: colors.gold,
  },
  listItemPressed: {
    backgroundColor: colors.panelRaised,
  },
  listItemBody: {
    flex: 1,
    gap: 2,
  },
  listName: {
    ...typography.display,
    color: colors.cream,
    fontSize: 16,
  },
  listMeta: {
    color: colors.textDim,
    fontSize: 13,
  },
  listChevron: {
    color: colors.gold,
    fontSize: 28,
    lineHeight: 28,
    fontWeight: "300",
  },
  retryBanner: {
    minHeight: touchMin,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.panel,
    borderBottomWidth: 1,
    borderBottomColor: colors.orange,
  },
  retryText: {
    color: colors.goldBright,
    fontWeight: "600",
  },
});

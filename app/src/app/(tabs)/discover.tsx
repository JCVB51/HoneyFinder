// Discover: ZIP/radius search with MapLibre map + list. Built on the original map spike.

import { useEffect, useRef, useState } from "react";
import {
  FlatList,
  Keyboard,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Map,
  Camera,
  GeoJSONSource,
  Layer,
  type CameraBoundsStop,
  type CameraCenterStop,
  type CameraStop,
} from "@maplibre/maplibre-react-native";

import { useMapSearch, type SearchArea } from "../../map-search";
import { MAP_STYLE } from "../../config";
import {
  fetchSellers,
  fetchSellersNear,
  type NearbyResult,
  type NearbySeller,
  type Seller,
} from "../../api";
import { colors, radii, spacing, touchMin, typography } from "../../theme";

const BAKERSFIELD: [number, number] = [-119.02, 35.37];
const RADII = [5, 10, 25, 50];

type ViewMode = "map" | "list" | "split";

function searchResultView({
  sellers,
  center,
  radiusMiles,
}: NearbyResult): CameraBoundsStop | CameraCenterStop {
  if (sellers.length === 0) {
    return { center: [center.lng, center.lat], zoom: radiusMiles > 25 ? 8 : 10 };
  }

  let west = sellers[0].lng;
  let east = west;
  let south = sellers[0].lat;
  let north = south;
  for (const { lng, lat } of sellers) {
    west = Math.min(west, lng);
    east = Math.max(east, lng);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }

  // Several sellers can share the same approximate location.
  if (west === east && south === north) {
    return { center: [west, south], zoom: 12 };
  }

  return {
    bounds: [west, south, east, north],
    // Leave room for MapLibre's attribution along the bottom edge.
    padding: { top: 24, right: 24, bottom: 48, left: 24 },
  };
}

export default function DiscoverScreen() {
  const { replay, recordRecent } = useMapSearch();
  return <DiscoveryMap key={replay?.id ?? 0} initialArea={replay?.area ?? null} recordRecent={recordRecent} />;
}

function DiscoveryMap({ initialArea, recordRecent }: {
  initialArea: SearchArea | null;
  recordRecent: (area: SearchArea) => void;
}) {
  const fittedResults = useRef<CameraBoundsStop | null>(null);

  function releaseSearchFit() {
    fittedResults.current = null;
  }

  const [zip, setZip] = useState(initialArea?.zip ?? "");
  const [radius, setRadius] = useState(initialArea?.radius ?? 10);
  // The submitted area stays separate from edits in the form.
  const [request, setRequest] = useState<{ area: SearchArea | null }>({ area: initialArea });
  const [sellers, setSellers] = useState<(Seller | NearbySeller)[]>([]);
  const [locationSellers, setLocationSellers] = useState<Seller[] | null>(null);
  const [busy, setBusy] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [invalidZip, setInvalidZip] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const sellerList = useRef<FlatList<Seller | NearbySeller>>(null);
  const [rowHighlight, setRowHighlight] = useState<{ id: number } | null>(null);
  const retryScroll = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (!rowHighlight || viewMode !== "split") return;
    const index = sellers.findIndex(seller => seller.id === rowHighlight.id);
    if (index < 0) return;
    sellerList.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    const timer = setTimeout(() => setRowHighlight(null), 1800);
    return () => {
      clearTimeout(timer);
      clearTimeout(retryScroll.current);
    };
  }, [rowHighlight, sellers, viewMode]);

  const [cameraMove, setCameraMove] = useState<{ id: number; stop: CameraStop }>({
    id: 0, stop: { center: BAKERSFIELD, zoom: 9, duration: 0 },
  });

  function moveCamera(view: CameraCenterStop | CameraBoundsStop, duration: number) {
    // Issue each move to the mounted Camera, including repeated fits to the same pins.
    setCameraMove(previous => ({
      id: previous.id + 1,
      stop: { ...view, easing: "fly", duration },
    }));
  }

  const pinData: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: sellers.map((s) => ({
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
    const controller = new AbortController();
    const { area } = request;
    async function load() {
      try {
        if (area) {
          const result = await fetchSellersNear(
            area.zip,
            area.radius,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          setSellers(result.sellers);
          recordRecent(area);
          const nextView = searchResultView(result);
          fittedResults.current = "bounds" in nextView ? nextView : null;
          moveCamera(nextView, 800);
        } else {
          const all = await fetchSellers(controller.signal);
          if (!controller.signal.aborted) setSellers(all);
        }
      } catch (err) {
        if (!controller.signal.aborted) setLoadError((err as Error).message);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [request, recordRecent]);

  function loadArea(area: SearchArea | null) {
    releaseSearchFit();
    setRowHighlight(null);
    setSellers([]);
    setLocationSellers(null);
    setSelectedId(null);
    setInvalidZip(false);
    setLoadError(null);
    setBusy(true);
    setRequest({ area });
  }

  function search() {
    if (!/^\d{5}$/.test(zip)) {
      setInvalidZip(true);
      return;
    }
    Keyboard.dismiss();
    loadArea({ zip, radius });
  }

  function clearSearch() {
    Keyboard.dismiss();
    setZip("");
    const initial = { center: BAKERSFIELD, zoom: 9 };
    moveCamera(initial, 800);
    loadArea(null);
  }

  function focusSeller(s: Seller) {
    releaseSearchFit();
    setRowHighlight(null);
    setSelectedId(s.id);
    const center: [number, number] = [s.lng, s.lat];
    moveCamera({ center, zoom: 12 }, 800);
  }

  function closePicker() {
    setLocationSellers(null);
  }

  function openSeller(s: Seller) {
    closePicker();
    focusSeller(s);
    router.push({ pathname: "/sellers/[id]", params: { id: String(s.id) } });
  }

  function selectMapSeller(seller: Seller) {
    if (viewMode !== "split") {
      openSeller(seller);
      return;
    }
    closePicker();
    setSelectedId(seller.id);
    setRowHighlight({ id: seller.id });
  }

  const showMap = viewMode === "map" || viewMode === "split";
  const showList = viewMode === "list" || viewMode === "split";

  const count = sellers.length === 1 ? "1 seller" : `${sellers.length} sellers`;
  const resultLabel = request.area
    ? `${count} within ${request.area.radius} mi of ${request.area.zip}`
    : `${count} in the directory`;

  return (
    <SafeAreaView style={styles.screen} edges={["left", "right"]}>
      <View style={styles.searchPanel}>
        <View style={styles.row}>
          <TextInput
            style={styles.input}
            placeholder="ZIP code, e.g. 93301"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            maxLength={5}
            value={zip}
            onFocus={releaseSearchFit}
            onChangeText={(value) => {
              setZip(value);
              setInvalidZip(false);
            }}
            onSubmitEditing={search}
            accessibilityLabel="ZIP code"
            returnKeyType="search"
          />
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && styles.primaryBtnPressed,
            ]}
            onPress={search}
            accessibilityRole="button"
            accessibilityLabel="Search sellers by ZIP"
          >
            <Text style={styles.primaryBtnText}>Search</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.ghostBtn,
              pressed && styles.ghostBtnPressed,
            ]}
            onPress={clearSearch}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Text style={styles.ghostBtnText}>Clear</Text>
          </Pressable>
        </View>

        <View style={styles.row}>
          <Text style={styles.filterLabel}>Radius</Text>
          {RADII.map((r) => (
            <Pressable
              key={r}
              style={[styles.chip, r === radius && styles.chipSelected]}
              onPress={() => setRadius(r)}
              accessibilityRole="button"
              accessibilityState={{ selected: r === radius }}
              accessibilityLabel={`${r} miles`}
            >
              <Text
                style={[
                  styles.chipText,
                  r === radius && styles.chipTextSelected,
                ]}
              >
                {r} mi
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.modes}>
          {(["split", "map", "list"] as ViewMode[]).map((mode) => (
            <Pressable
              key={mode}
              style={[
                styles.modeChip,
                viewMode === mode && styles.modeChipSelected,
              ]}
              onPress={() => { setRowHighlight(null); setViewMode(mode); }}
              accessibilityRole="button"
              accessibilityState={{ selected: viewMode === mode }}
              accessibilityLabel={`${mode} view`}
            >
              <Text
                style={[
                  styles.modeChipText,
                  viewMode === mode && styles.modeChipTextSelected,
                ]}
              >
                {mode === "split"
                  ? "Map + list"
                  : mode === "map"
                    ? "Map"
                    : "List"}
              </Text>
            </Pressable>
          ))}
        </View>

        {invalidZip && (
          <Text accessibilityRole="alert" style={styles.statusError}>
            Enter a 5-digit ZIP code.
          </Text>
        )}
        <View style={styles.resultLine}>
          <Text
            style={[styles.status, loadError && styles.statusError]}
            accessibilityLiveRegion="polite"
          >
            {loadError ?? (busy ? "Loading sellers…" : resultLabel)}
          </Text>
          {loadError && (
            <Pressable
              accessibilityRole="button"
              style={styles.ghostBtn}
              onPress={() => loadArea(request.area)}
            >
              <Text style={styles.ghostBtnText}>Retry</Text>
            </Pressable>
          )}
        </View>
      </View>

      {showMap ? (
        <View
          style={[styles.mapWrap, viewMode === "map" && styles.mapFlex]}
          onLayout={() => {
            // The tab bar returns after the keyboard hides, resizing the native map.
            const view = fittedResults.current;
            if (view) moveCamera(view, 0);
          }}
          onTouchStart={releaseSearchFit}
        >
          <Map style={styles.map} mapStyle={MAP_STYLE}>
            <Camera key={cameraMove.id} {...cameraMove.stop} />
            <GeoJSONSource
              id="sellers"
              data={pinData}
              onPress={(e) => {
                const props = e.nativeEvent.features[0]?.properties;
                const pin = sellers.find((s) => s.id === Number(props?.id));
                if (!pin) return;

                const matches = sellers.filter((s) => s.lat === pin.lat && s.lng === pin.lng);
                if (matches.length > 1) {
                  setLocationSellers(matches);
                } else {
                  selectMapSeller(pin);
                }
              }}
            >
              <Layer
                id="seller-pins"
                type="circle"
                paint={{
                  "circle-radius": [
                    "case",
                    ["==", ["get", "selected"], 1],
                    11,
                    8,
                  ],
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
          <FlatList
            ref={sellerList}
            data={sellers}
            onScrollToIndexFailed={({ index, averageItemLength }) => {
              // Bring an unmeasured row into the render window, then center it.
              sellerList.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
              clearTimeout(retryScroll.current);
              retryScroll.current = setTimeout(() => {
                sellerList.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
              }, 100);
            }}
            keyExtractor={(s) => String(s.id)}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={
              sellers.length === 0 ? styles.listEmpty : styles.listContent
            }
            ListEmptyComponent={
              !busy && !loadError ? (
                <Text style={styles.emptyList}>
                  {request.area
                    ? "No sellers match this ZIP and radius."
                    : "No public sellers to show yet."}
                </Text>
              ) : undefined
            }
            renderItem={({ item }) => {
              const miles = "miles" in item ? item.miles : undefined;
              const selected = item.id === selectedId;
              return (
                <Pressable
                  style={({ pressed }) => [
                    styles.listItem,
                    selected && styles.listItemSelected,
                    item.id === rowHighlight?.id && styles.listItemHighlight,
                    pressed && styles.listItemPressed,
                  ]}
                  onPress={() => openSeller(item)}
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

      {locationSellers && (
        <Modal transparent animationType="fade" onRequestClose={closePicker}>
          <View style={styles.pickerBackdrop}>
            <Pressable
              accessible={false}
              style={StyleSheet.absoluteFill}
              onPress={closePicker}
            />
            <View style={styles.pickerPanel} accessibilityViewIsModal>
              <Text accessibilityRole="header" style={styles.pickerTitle}>
                Sellers at this location
              </Text>
              <FlatList
                data={locationSellers}
                keyExtractor={(seller) => String(seller.id)}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityHint={viewMode === "split" ? "Shows this seller in the list" : "Opens seller profile"}
                    onPress={() => selectMapSeller(item)}
                    style={({ pressed }) => [styles.listItem, pressed && styles.listItemPressed]}
                  >
                    <Text style={[styles.listItemBody, styles.listName]}>{item.name}</Text>
                    <Text accessible={false} style={styles.listChevron}>›</Text>
                  </Pressable>
                )}
              />
              <Pressable
                accessibilityRole="button"
                onPress={closePicker}
                style={({ pressed }) => [styles.pickerClose, pressed && styles.listItemPressed]}
              >
                <Text style={styles.ghostBtnText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchPanel: {
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    alignItems: "center",
  },
  filterLabel: { color: colors.secondary, fontSize: 13, fontWeight: "600" },
  resultLine: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  input: {
    flex: 1,
    minWidth: 120,
    minHeight: touchMin,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    color: colors.text,
    backgroundColor: colors.surface,
    fontSize: 16,
  },
  primaryBtn: {
    minHeight: touchMin,
    minWidth: touchMin + 24,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.gold,
    borderRadius: radii.control,
  },
  primaryBtnPressed: {
    opacity: 0.85,
  },
  primaryBtnText: {
    color: colors.background,
    fontWeight: "700",
    fontSize: 15,
  },
  ghostBtn: {
    minHeight: touchMin,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: radii.control,
  },
  ghostBtnPressed: {
    backgroundColor: colors.surface,
  },
  ghostBtnText: {
    color: colors.secondary,
    fontWeight: "600",
  },
  chip: {
    minHeight: touchMin,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: radii.control,
  },
  chipSelected: {
    backgroundColor: colors.goldSurface,
    borderColor: colors.gold,
  },
  chipText: {
    color: colors.secondary,
    fontWeight: "600",
  },
  chipTextSelected: {
    color: colors.gold,
  },
  modes: {
    flexDirection: "row",
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.control,
    padding: 2,
  },
  modeChip: {
    flex: 1,
    minHeight: touchMin,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
    borderRadius: radii.control - 2,
  },
  modeChipSelected: { backgroundColor: colors.raised },
  modeChipText: { color: colors.muted, fontSize: 14, fontWeight: "500" },
  modeChipTextSelected: { color: colors.gold, fontWeight: "700" },
  status: { flex: 1, color: colors.secondary, fontSize: 13 },
  statusError: { color: colors.danger, fontSize: 13 },
  mapWrap: {
    flex: 3,
    minHeight: 0,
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
    backgroundColor: colors.background,
    minHeight: 0,
  },
  listFlex: {
    flex: 1,
  },
  listContent: {
    paddingBottom: spacing.sm,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: "center",
    padding: spacing.xl,
  },
  emptyList: {
    color: colors.muted,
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
  pickerBackdrop: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.lg,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
  },
  pickerPanel: {
    width: "100%",
    maxWidth: 440,
    maxHeight: "75%",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.control,
    overflow: "hidden",
  },
  pickerTitle: {
    ...typography.display,
    fontSize: 20,
    color: colors.text,
    padding: spacing.lg,
  },
  pickerClose: {
    minHeight: touchMin,
    justifyContent: "center",
    alignItems: "center",
  },
  listItemSelected: {
    backgroundColor: colors.surface,
    borderLeftWidth: 3,
    borderLeftColor: colors.gold,
  },
  listItemHighlight: { backgroundColor: colors.goldSurface },
  listItemPressed: {
    backgroundColor: colors.raised,
  },
  listItemBody: {
    flex: 1,
    gap: 2,
  },
  listName: {
    ...typography.display,
    color: colors.text,
    fontSize: 16,
  },
  listMeta: {
    color: colors.muted,
    fontSize: 13,
  },
  listChevron: {
    color: colors.gold,
    fontSize: 28,
    lineHeight: 28,
    fontWeight: "300",
  },
});

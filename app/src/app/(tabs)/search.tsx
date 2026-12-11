import { router, useNavigation } from "expo-router";
import type { BottomTabNavigationProp } from "expo-router/tabs";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Keyboard, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { fetchSellers, fetchCatalogProducts, type CatalogProduct, type Seller } from "../../api";
import { Action } from "../../components/Action";
import { NavigationRow } from "../../components/NavigationRow";
import { StatusBlock } from "../../components/StatusBlock";
import { useRecentSearches } from "../../recent-searches";
import { colors, radii, spacing, touchMin } from "../../theme";

type Row =
  | { key: string; heading: string }
  | { key: string; seller: Seller }
  | { key: string; product: CatalogProduct };

export default function SearchScreen() {
  const navigation = useNavigation<BottomTabNavigationProp<{ search: undefined }>>();
  const list = useRef<FlatList<Row>>(null);
  const { recent, record, sessionOnly } = useRecentSearches();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const directory = await fetchSellers(controller.signal);
        if (controller.signal.aborted) return;
        setSellers(directory);
        const items = await fetchCatalogProducts(directory, controller.signal);
        if (!controller.signal.aborted) setProducts(items);
      } catch (err) {
        if (!controller.signal.aborted) setError((err as Error).message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  const clearSearch = useCallback(() => {
    Keyboard.dismiss();
    setInput("");
    setQuery("");
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  useEffect(() => navigation.addListener("tabPress", clearSearch), [navigation, clearSearch]);

  function search(value: string) {
    Keyboard.dismiss();
    const term = value.trim();
    setInput(term);
    setQuery(term);
    record(term);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }

  const rows: Row[] = [];
  if (query) {
    const term = query.toLowerCase();
    const sellerMatches = sellers.filter(s => s.name.toLowerCase().includes(term));
    const productMatches = products.filter(p => p.title.toLowerCase().includes(term) || p.publicCode.toLowerCase() === term);
    if (sellerMatches.length) rows.push({ key: "sellers", heading: "Sellers" });
    for (const seller of sellerMatches) rows.push({ key: `s-${seller.id}`, seller });
    if (productMatches.length) rows.push({ key: "products", heading: "Products" });
    for (const product of productMatches) rows.push({ key: `p-${product.seller.id}-${product.id}`, product });
  }

  return (
    <SafeAreaView style={styles.screen} edges={["left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.label}>Seller name, product name, or label code</Text>
        <View style={styles.form}>
          <TextInput
            accessibilityLabel="Seller name, product name, or label code"
            value={input}
            onChangeText={setInput}
            onSubmitEditing={event => search(event.nativeEvent.text)}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Name or code"
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
          <Action label="Search" onPress={() => search(input)} />
          {(input.length > 0 || query.length > 0) && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={clearSearch}
              style={({ pressed }) => [styles.clear, pressed && styles.clearPressed]}
            >
              <Text style={styles.clearLabel}>Clear</Text>
            </Pressable>
          )}
        </View>
      </View>
      <FlatList ref={list} data={rows} keyExtractor={item => item.key} keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            {!query && recent.length > 0 && (
              <View>
                <Text accessibilityRole="header" style={styles.section}>Recent searches</Text>
                {recent.map(term => (
                  <Pressable
                    key={term.toLowerCase()}
                    accessibilityRole="button"
                    accessibilityLabel={`Search again for ${term}`}
                    style={({ pressed }) => [styles.recentRow, pressed && styles.clearPressed]}
                    onPress={() => search(term)}
                  >
                    <Text accessible={false} style={styles.clock}>◷</Text>
                    <Text style={styles.recentTerm}>{term}</Text>
                  </Pressable>
                ))}
                {sessionOnly && <Text style={styles.label}>Recent searches are available for this session only.</Text>}
              </View>
            )}
            {!query && recent.length === 0 && sellers.length > 0 && (
              <View>
                <Text accessibilityRole="header" style={styles.section}>Try a search</Text>
                <NavigationRow title={sellers[0].name} detail="Seller name" onPress={() => search(sellers[0].name)} />
                {products[0] && <NavigationRow title={products[0].publicCode} detail="Product code"
                  onPress={() => search(products[0].publicCode)} />}
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => {
          if ("heading" in item) return <Text accessibilityRole="header" style={styles.section}>{item.heading}</Text>;
          if ("seller" in item) return (
            <NavigationRow title={item.seller.name} detail={`ZIP ${item.seller.zip}`}
              onPress={() => router.push({ pathname: "/sellers/[id]", params: { id: item.seller.id } })} />
          );
          const { product } = item;
          return <NavigationRow title={product.title} detail={`${product.seller.name} · ${product.publicCode}`}
            onPress={() => {
              if (product.publicCode.toLowerCase() === query.toLowerCase()) {
                router.push({ pathname: "/qr/[code]", params: { code: product.publicCode } });
              } else {
                router.push({ pathname: "/products/[sellerId]/[slug]", params: { sellerId: product.seller.id, slug: product.slug } });
              }
            }} />;
        }}
        ListFooterComponent={
          <StatusBlock loading={loading} error={error}
            empty={query && !rows.length ? `No sellers or products found for “${query}”.` : null}
            onRetry={() => { setLoading(true); setError(""); setAttempt(n => n + 1); }} />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.sm, padding: spacing.lg, paddingBottom: 0 },
  form: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  label: { color: colors.secondary, fontSize: 14 },
  input: { flex: 1, minWidth: 0, minHeight: touchMin, color: colors.text, fontSize: 16,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outline,
    borderRadius: radii.control, paddingHorizontal: spacing.md },
  clear: {
    minHeight: touchMin, minWidth: touchMin, paddingHorizontal: spacing.md,
    justifyContent: "center", alignItems: "center",
    borderWidth: 1, borderColor: colors.outline, borderRadius: radii.control,
  },
  clearPressed: { backgroundColor: colors.surface },
  clearLabel: { color: colors.secondary, fontSize: 15, fontWeight: "600" },
  recentRow: {
    minHeight: touchMin + 8, flexDirection: "row", alignItems: "center", gap: spacing.md,
    paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  clock: { color: colors.muted, fontSize: 20 },
  recentTerm: { flex: 1, color: colors.text, fontSize: 16 },
  section: { color: colors.text, fontSize: 17, fontWeight: "600", marginTop: spacing.lg },
});

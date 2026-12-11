import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";

import {
  fetchSeller,
  fetchSellerProducts,
  type ProductSummary,
  type Seller,
} from "../../api";
import { useSavedSellers, type SavedSeller } from "../../saved-sellers";
import { averageRating, reviewedSeller, sampleReviews } from "../../sample-reviews";
import { Screen } from "../../components/Screen";
import { StatusBlock } from "../../components/StatusBlock";
import { colors, radii, spacing, touchMin, typography } from "../../theme";

function SellerHeading({ seller }: { seller: SavedSeller }) {
  const { sellers, busy, error, toggle, reload } = useSavedSellers();
  const saved = sellers?.some(row => row.id === seller.id) ?? false;
  const disabled = sellers === null || busy;

  return (
    <>
      <View style={styles.headingRow}>
        <Text accessibilityRole="header" style={styles.title}>{seller.name}</Text>
        <Pressable
          accessibilityRole="togglebutton"
          accessibilityLabel={`Save ${seller.name}`}
          accessibilityState={{ checked: saved, disabled }}
          disabled={disabled}
          onPress={() => void toggle(seller)}
          style={({ pressed }) => [styles.bookmark, (pressed || disabled) && styles.dimmed]}
        >
          <Image accessible={false} source={require("../../../assets/navigation/saved.png")}
            style={[styles.bookmarkIcon, saved && styles.savedIcon]} />
          <Text style={[styles.bookmarkText, saved && styles.savedText]}>{saved ? "Saved" : "Save"}</Text>
        </Pressable>
      </View>
      <Text style={styles.meta}>ZIP {seller.zip} · Approximate map location</Text>
      {saved && (
        <Pressable accessibilityRole="link" onPress={() => router.dismissTo("/saved")}
          style={({ pressed }) => [styles.viewSaved, pressed && styles.dimmed]}>
          <Text style={styles.savedText}>View Saved ›</Text>
        </Pressable>
      )}
      {error && (sellers === null
        ? <StatusBlock error={error} onRetry={reload} />
        : <Text accessibilityRole="alert" style={styles.saveError}>{error}</Text>)}
    </>
  );
}

export default function SellerProfileScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const valid = Number.isInteger(id) && id > 0;
  const { sellers: bookmarks } = useSavedSellers();
  const savedSummary = bookmarks?.find(row => row.id === id);

  const [seller, setSeller] = useState<Seller | null>(null);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(valid);
  const [error, setError] = useState<string | null>(
    valid ? null : "Invalid seller id",
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!valid) return;

    let cancelled = false;
    (async () => {
      try {
        const [detail, productData] = await Promise.all([
          fetchSeller(id),
          fetchSellerProducts(id),
        ]);
        if (cancelled) return;
        setSeller(detail.seller);
        setDisclaimer(detail.originDisclaimer);
        setProducts(productData.products);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setSeller(null);
        setProducts([]);
        setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, valid, reloadKey]);

  const retry = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  async function openContact(url: string) {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        "Unable to open contact",
        "Use the contact details shown on this profile.",
      );
    }
  }

  return (
    <Screen>
      <StatusBlock
        loading={loading}
        error={error}
        onRetry={valid ? retry : undefined}
        retryLabel="Reload seller"
      />

      {error && !seller && savedSummary && (
        <View style={styles.hero}><SellerHeading seller={savedSummary} /></View>
      )}
      {seller && !loading ? (
        <>
          <View style={styles.hero}>
            <SellerHeading seller={seller} />
            {seller.description?.trim() ? (
              <Text style={styles.copy}>{seller.description.trim()}</Text>
            ) : (
              <Text style={styles.missing}>
                No public description was provided.
              </Text>
            )}

            {seller.publicPhone ? (
              <Pressable
                style={styles.linkRow}
                onPress={() => openContact(`tel:${seller.publicPhone}`)}
                accessibilityRole="link"
                accessibilityLabel={`Call ${seller.publicPhone}`}
              >
                <Text style={styles.linkLabel}>Phone</Text>
                <Text style={styles.linkValue}>{seller.publicPhone}</Text>
              </Pressable>
            ) : null}

            {seller.websiteUrl ? (
              <Pressable
                style={styles.linkRow}
                onPress={() => {
                  const url = seller.websiteUrl?.trim();
                  if (url && /^https?:\/\//i.test(url)) void openContact(url);
                  else Alert.alert("Website address", url);
                }}
                accessibilityRole="link"
                accessibilityLabel="Open website"
              >
                <Text style={styles.linkLabel}>Website</Text>
                <Text style={styles.linkValue}>{seller.websiteUrl}</Text>
              </Pressable>
            ) : null}
          </View>

          {disclaimer ? (
            <Text style={styles.disclaimer}>{disclaimer}</Text>
          ) : null}

          {seller.name === reviewedSeller.name && seller.zip === reviewedSeller.zip && (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`Reviews, ${averageRating} out of 5, ${sampleReviews.length} reviews`}
              onPress={() => router.push("/sellers/central-valley-apiary/reviews")}
              style={({ pressed }) => [styles.reviewsRow, pressed && styles.dimmed]}
            >
              <Text style={[styles.productBody, styles.sectionTitle]}>Reviews</Text>
              <Text style={styles.meta}>
                <Text style={styles.savedText}>★ {averageRating}</Text> · {sampleReviews.length} reviews
              </Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          )}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Published products</Text>
            {products.length === 0 ? (
              <StatusBlock empty="This seller has no published products yet." />
            ) : (
              products.map((product) => (
                <Pressable
                  key={product.id}
                  style={({ pressed }) => [
                    styles.productRow,
                    pressed && styles.productPressed,
                  ]}
                  onPress={() =>
                    router.push({
                      pathname: "/products/[sellerId]/[slug]",
                      params: {
                        sellerId: String(seller.id),
                        slug: product.slug,
                      },
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={product.title}
                  accessibilityHint="Opens product information"
                >
                  <View style={styles.productBody}>
                    <Text style={styles.productTitle}>{product.title}</Text>
                    <Text style={styles.productMeta}>
                      {[product.honeyType, product.availabilityNotes]
                        .filter(Boolean)
                        .join(" · ") || "Honey product"}
                    </Text>
                  </View>
                  <Text style={styles.chevron}>›</Text>
                </Pressable>
              ))
            )}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  headingRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  bookmark: {
    minHeight: touchMin, minWidth: touchMin, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: spacing.xs,
  },
  bookmarkIcon: { width: 18, height: 18, tintColor: colors.muted },
  savedIcon: { tintColor: colors.gold },
  bookmarkText: { color: colors.muted, fontWeight: "500" },
  savedText: { color: colors.gold, fontWeight: "600" },
  viewSaved: { alignSelf: "flex-start", minHeight: touchMin, justifyContent: "center" },
  dimmed: { opacity: 0.6 },
  saveError: { color: colors.danger },
  title: {
    flex: 1,
    ...typography.display,
    color: colors.text,
    fontSize: 26,
  },
  meta: {
    color: colors.muted,
    fontSize: 13,
  },
  copy: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  missing: {
    color: colors.muted,
    fontStyle: "italic",
    marginTop: spacing.sm,
  },
  linkRow: {
    minHeight: touchMin,
    justifyContent: "center",
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    marginTop: spacing.sm,
  },
  linkLabel: {
    ...typography.eyebrow,
    fontSize: 11,
  },
  linkValue: {
    color: colors.goldPressed,
    fontSize: 15,
  },
  disclaimer: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  reviewsRow: {
    minHeight: touchMin + 8,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.display,
    color: colors.text,
    fontSize: 18,
  },
  productRow: {
    minHeight: touchMin + 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  productPressed: {
    borderColor: colors.gold,
    backgroundColor: colors.raised,
  },
  productBody: {
    flex: 1,
    gap: 2,
  },
  productTitle: {
    color: colors.text,
    fontWeight: "700",
    fontSize: 16,
  },
  productMeta: {
    color: colors.muted,
    fontSize: 13,
  },
  chevron: {
    color: colors.gold,
    fontSize: 28,
    lineHeight: 28,
  },
});

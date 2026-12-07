import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";

import { fetchSeller, fetchSellerProducts, type ProductSummary, type Seller } from "../../api";
import { Screen } from "../../components/Screen";
import { StatusBlock } from "../../components/StatusBlock";
import { colors, radii, spacing, touchMin, typography } from "../../theme";

export default function SellerProfileScreen() {
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const valid = Number.isInteger(id) && id > 0;

  const [seller, setSeller] = useState<Seller | null>(null);
  const [disclaimer, setDisclaimer] = useState<string | null>(null);
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [loading, setLoading] = useState(valid);
  const [error, setError] = useState<string | null>(valid ? null : "Invalid seller id");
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

  async function openWebsite(url: string) {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) await Linking.openURL(url);
    } catch {
      // No toast system in this phase.
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: seller?.name ?? "Seller" }} />
      <Screen>
        <Text style={styles.eyebrow}>Public seller profile</Text>

        <StatusBlock
          loading={loading}
          error={error}
          onRetry={valid ? retry : undefined}
          retryLabel="Reload seller"
        />

        {seller && !loading ? (
          <>
            <View style={styles.hero}>
              <Text style={styles.title}>{seller.name}</Text>
              <Text style={styles.meta}>ZIP {seller.zip} · Approximate map location</Text>
              {seller.description?.trim() ? (
                <Text style={styles.copy}>{seller.description.trim()}</Text>
              ) : (
                <Text style={styles.missing}>No public description was provided.</Text>
              )}

              {seller.publicPhone ? (
                <Pressable
                  style={styles.linkRow}
                  onPress={() => Linking.openURL(`tel:${seller.publicPhone}`)}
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
                  onPress={() => openWebsite(seller.websiteUrl!)}
                  accessibilityRole="link"
                  accessibilityLabel="Open website"
                >
                  <Text style={styles.linkLabel}>Website</Text>
                  <Text style={styles.linkValue} numberOfLines={1}>
                    {seller.websiteUrl}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {disclaimer ? <Text style={styles.disclaimer}>{disclaimer}</Text> : null}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Published products</Text>
              {products.length === 0 ? (
                <StatusBlock empty="This seller has no published products yet." />
              ) : (
                products.map((product) => (
                  <Pressable
                    key={product.id}
                    style={({ pressed }) => [styles.productRow, pressed && styles.productPressed]}
                    onPress={() =>
                      router.push({
                        pathname: "/products/[sellerId]/[slug]",
                        params: { sellerId: String(seller.id), slug: product.slug },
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
    </>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    ...typography.eyebrow,
  },
  hero: {
    backgroundColor: colors.panel,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.sharp,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  title: {
    ...typography.display,
    color: colors.cream,
    fontSize: 26,
  },
  meta: {
    color: colors.textDim,
    fontSize: 13,
  },
  copy: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  missing: {
    color: colors.textDim,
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
    color: colors.goldBright,
    fontSize: 15,
  },
  disclaimer: {
    color: colors.textDim,
    fontSize: 13,
    lineHeight: 18,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.display,
    color: colors.cream,
    fontSize: 18,
  },
  productRow: {
    minHeight: touchMin + 8,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.panel,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.sharp,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  productPressed: {
    borderColor: colors.gold,
    backgroundColor: colors.panelRaised,
  },
  productBody: {
    flex: 1,
    gap: 2,
  },
  productTitle: {
    color: colors.cream,
    fontWeight: "700",
    fontSize: 16,
  },
  productMeta: {
    color: colors.textDim,
    fontSize: 13,
  },
  chevron: {
    color: colors.gold,
    fontSize: 28,
    lineHeight: 28,
  },
});

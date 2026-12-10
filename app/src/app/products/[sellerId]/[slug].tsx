import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";

import { fetchProduct, type Product } from "../../../api";
import { OriginFacts } from "../../../components/OriginFacts";
import { Action } from "../../../components/Action";
import { Screen } from "../../../components/Screen";
import { StatusBlock } from "../../../components/StatusBlock";
import { colors, radii, spacing, touchMin, typography } from "../../../theme";

export default function ProductScreen() {
  const { sellerId: sellerIdParam, slug } = useLocalSearchParams<{
    sellerId: string;
    slug: string;
  }>();
  const sellerId = Number(sellerIdParam);
  const slugValue = Array.isArray(slug) ? slug[0] : slug;
  const valid =
    Number.isInteger(sellerId) && sellerId > 0 && Boolean(slugValue);

  const [product, setProduct] = useState<Product | null>(null);
  const [sellerName, setSellerName] = useState("");
  const [loading, setLoading] = useState(valid);
  const [error, setError] = useState<string | null>(
    valid ? null : "Open a product from a seller profile.",
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!valid || !slugValue) return;

    let cancelled = false;
    (async () => {
      try {
        const data = await fetchProduct(sellerId, slugValue);
        if (cancelled) return;
        setProduct(data.product);
        setSellerName(data.seller.name);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setProduct(null);
        setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [sellerId, slugValue, valid, reloadKey]);

  const retry = useCallback(() => {
    if (!valid) {
      router.replace("/discover");
      return;
    }
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, [valid]);

  return (
    <>
      <Stack.Screen options={{ title: product?.title ?? "Product" }} />
      <Screen>
        <Text style={styles.eyebrow}>Product information</Text>

        <StatusBlock
          loading={loading}
          error={error}
          onRetry={retry}
          retryLabel={valid ? "Reload product" : "Back to Discover"}
        />

        {product && !loading ? (
          <>
            <View style={styles.hero}>
              <Text style={styles.title}>{product.title}</Text>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/sellers/[id]",
                    params: { id: String(product.sellerId) },
                  })
                }
                accessibilityRole="link"
                style={styles.sellerLink}
              >
                <Text style={styles.lede}>
                  From <Text style={styles.link}>{sellerName || "seller"}</Text>
                </Text>
              </Pressable>
              {product.honeyType ? (
                <Text style={styles.meta}>{product.honeyType}</Text>
              ) : null}
            </View>

            <OriginFacts
              disclaimer={product.originDisclaimer}
              floralSource={product.floralSource}
              harvestNotes={product.harvestNotes}
              originNotes={product.originNotes}
              batchCode={product.batchCode}
            />

            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.copy}>
                {product.description?.trim() ||
                  "No public description was provided."}
              </Text>
              {product.availabilityNotes?.trim() ? (
                <>
                  <Text style={[styles.sectionTitle, styles.spaced]}>
                    Availability
                  </Text>
                  <Text style={styles.copy}>
                    {product.availabilityNotes.trim()}
                  </Text>
                </>
              ) : null}
            </View>

            {product.publicCode ? (
              <Action
                label="View QR information"
                onPress={() =>
                  router.push({
                    pathname: "/qr/[code]",
                    params: { code: product.publicCode },
                  })
                }
              />
            ) : null}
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
    gap: spacing.sm,
  },
  title: {
    ...typography.display,
    color: colors.text,
    fontSize: 26,
  },
  sellerLink: {
    minHeight: touchMin / 2,
    justifyContent: "center",
  },
  lede: {
    color: colors.secondary,
    fontSize: 15,
  },
  link: {
    color: colors.goldPressed,
    fontWeight: "700",
  },
  meta: {
    color: colors.gold,
    fontSize: 14,
    fontWeight: "600",
  },
  panel: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.display,
    color: colors.text,
    fontSize: 18,
  },
  spaced: {
    marginTop: spacing.md,
  },
  copy: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
});

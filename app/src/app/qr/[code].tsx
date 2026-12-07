import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";

import { fetchQr, type QrResult } from "../../api";
import { OriginFacts } from "../../components/OriginFacts";
import { Screen } from "../../components/Screen";
import { StatusBlock } from "../../components/StatusBlock";
import { colors, radii, spacing, touchMin, typography } from "../../theme";

export default function QrInfoScreen() {
  const { code: codeParam } = useLocalSearchParams<{ code: string }>();
  const code = Array.isArray(codeParam) ? codeParam[0] : codeParam;
  const valid = Boolean(code);

  const [data, setData] = useState<QrResult | null>(null);
  const [loading, setLoading] = useState(valid);
  const [error, setError] = useState<string | null>(
    valid ? null : "This QR link is missing a product code.",
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!code) return;

    let cancelled = false;
    (async () => {
      try {
        const result = await fetchQr(code);
        if (cancelled) return;
        setData(result);
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setData(null);
        setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code, reloadKey]);

  const retry = useCallback(() => {
    if (!valid) {
      router.replace("/");
      return;
    }
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, [valid]);

  return (
    <>
      <Stack.Screen options={{ title: data?.product.title ?? "QR info" }} />
      <Screen>
        <Text style={styles.eyebrow}>QR product info</Text>
        <Text style={styles.lede}>
          Public destination for code <Text style={styles.code}>{code ?? "—"}</Text>. No
          sign-in required.
        </Text>

        <StatusBlock
          loading={loading}
          error={error}
          onRetry={retry}
          retryLabel={valid ? "Reload QR info" : "Find sellers"}
        />

        {data && !loading ? (
          <>
            <View style={styles.hero}>
              <Text style={styles.title}>{data.product.title}</Text>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/sellers/[id]",
                    params: { id: String(data.seller.id) },
                  })
                }
                accessibilityRole="link"
              >
                <Text style={styles.meta}>
                  Seller: <Text style={styles.link}>{data.seller.name}</Text>
                  {data.seller.zip ? ` · ZIP ${data.seller.zip}` : ""}
                </Text>
              </Pressable>
            </View>

            <OriginFacts
              disclaimer={data.originDisclaimer}
              floralSource={data.product.floralSource}
              harvestNotes={data.product.harvestNotes}
              originNotes={data.product.originNotes}
              batchCode={data.product.batchCode}
            />

            <View style={styles.panel}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.copy}>
                {data.product.description?.trim() || "No public description was provided."}
              </Text>
              {data.product.honeyType ? (
                <Text style={styles.tag}>{data.product.honeyType}</Text>
              ) : null}
              {data.product.availabilityNotes?.trim() ? (
                <Text style={styles.copy}>{data.product.availabilityNotes.trim()}</Text>
              ) : null}
              {data.product.publicCode ? (
                <Text style={styles.codeBlock}>Code {data.product.publicCode}</Text>
              ) : null}
            </View>

            <Pressable
              style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
              onPress={() =>
                router.push({
                  pathname: "/products/[sellerId]/[slug]",
                  params: {
                    sellerId: String(data.seller.id),
                    slug: data.product.slug,
                  },
                })
              }
              accessibilityRole="button"
              accessibilityLabel="Open full product page"
            >
              <Text style={styles.ctaText}>Open product page</Text>
            </Pressable>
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
  lede: {
    color: colors.creamMuted,
    fontSize: 15,
    lineHeight: 22,
  },
  code: {
    color: colors.amber,
    fontFamily: "monospace",
  },
  hero: {
    gap: spacing.sm,
  },
  title: {
    ...typography.display,
    color: colors.cream,
    fontSize: 26,
  },
  meta: {
    color: colors.creamMuted,
    fontSize: 15,
  },
  link: {
    color: colors.goldBright,
    fontWeight: "700",
  },
  panel: {
    backgroundColor: colors.panel,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.sharp,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.display,
    color: colors.cream,
    fontSize: 18,
  },
  copy: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
  tag: {
    alignSelf: "flex-start",
    color: colors.black,
    backgroundColor: colors.amber,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.sharp,
    fontWeight: "700",
    fontSize: 12,
    overflow: "hidden",
  },
  codeBlock: {
    marginTop: spacing.sm,
    color: colors.textDim,
    fontFamily: "monospace",
    fontSize: 12,
  },
  cta: {
    minHeight: touchMin,
    backgroundColor: colors.gold,
    borderRadius: radii.sharp,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  ctaPressed: {
    backgroundColor: colors.goldBright,
  },
  ctaText: {
    color: colors.black,
    fontWeight: "700",
    fontSize: 16,
  },
});

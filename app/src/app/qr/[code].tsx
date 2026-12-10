import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";

import { fetchQr, type QrResult } from "../../api";
import { OriginFacts } from "../../components/OriginFacts";
import { Action } from "../../components/Action";
import { Screen } from "../../components/Screen";
import { StatusBlock } from "../../components/StatusBlock";
import { colors, radii, spacing, typography } from "../../theme";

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
      router.replace("/discover");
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
        <Text style={styles.eyebrow}>Public product code</Text>
        <Text style={styles.lede}>
          <Text selectable style={styles.code}>
            {code ?? "—"}
          </Text>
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
                {data.product.description?.trim() ||
                  "No public description was provided."}
              </Text>
              {data.product.honeyType ? (
                <Text style={styles.tag}>{data.product.honeyType}</Text>
              ) : null}
              {data.product.availabilityNotes?.trim() ? (
                <Text style={styles.copy}>
                  {data.product.availabilityNotes.trim()}
                </Text>
              ) : null}
              {data.product.publicCode ? (
                <Text style={styles.codeBlock}>
                  Code {data.product.publicCode}
                </Text>
              ) : null}
            </View>

            <Action
              label="Open product page"
              onPress={() =>
                router.push({
                  pathname: "/products/[sellerId]/[slug]",
                  params: {
                    sellerId: String(data.seller.id),
                    slug: data.product.slug,
                  },
                })
              }
            />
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
    color: colors.secondary,
    fontSize: 15,
    lineHeight: 22,
  },
  code: {
    color: colors.gold,
    fontFamily: "monospace",
  },
  hero: {
    gap: spacing.sm,
  },
  title: {
    ...typography.display,
    color: colors.text,
    fontSize: 26,
  },
  meta: {
    color: colors.secondary,
    fontSize: 15,
  },
  link: {
    color: colors.goldPressed,
    fontWeight: "700",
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
  copy: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
  tag: {
    alignSelf: "flex-start",
    color: colors.background,
    backgroundColor: colors.gold,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.control,
    fontWeight: "700",
    fontSize: 12,
    overflow: "hidden",
  },
  codeBlock: {
    marginTop: spacing.sm,
    color: colors.muted,
    fontFamily: "monospace",
    fontSize: 12,
  },
});

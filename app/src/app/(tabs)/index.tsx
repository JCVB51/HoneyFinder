import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/Screen";
import { Action } from "../../components/Action";
import { colors, radii, spacing, typography } from "../../theme";

const shortcuts = [
  {
    title: "Product lookup",
    detail: "Enter the public code from a honey label.",
    href: "/lookup",
  },
  {
    title: "Saved sellers",
    detail: "Preview your saved list.",
    href: "/saved",
  },
] as const;

export default function HomeScreen() {
  return (
    <Screen inTab>
      <View style={styles.discovery}>
        <View style={styles.intro}>
          <View style={styles.introText}>
            <Text accessibilityRole="header" style={styles.title}>
              Find local honey
            </Text>
            <Text style={styles.copy}>
              Search by ZIP or explore sellers on the map.
            </Text>
          </View>
          <Image
            accessible={false}
            source={require("../../../assets/apiary.jpg")}
            style={styles.photo}
          />
        </View>
        <Action
          label="Discover sellers"
          onPress={() => router.navigate("/discover")}
        />
      </View>

      <View style={styles.tools}>
        {shortcuts.map((item) => (
          <Pressable
            key={item.href}
            accessibilityRole="link"
            onPress={() => router.navigate(item.href)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>{item.title}</Text>
              <Text style={styles.copy}>{item.detail}</Text>
            </View>
            <Text accessible={false} style={styles.chevron}>
              ›
            </Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  discovery: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    gap: spacing.lg,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.border,
  },
  intro: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  introText: { flex: 1, gap: spacing.sm },
  title: { ...typography.display, fontSize: 30, color: colors.text },
  copy: { color: colors.secondary, fontSize: 15, lineHeight: 21 },
  photo: { width: "32%", aspectRatio: 0.95, borderRadius: radii.control },
  tools: { borderTopWidth: 1, borderColor: colors.border },
  row: {
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  pressed: { backgroundColor: colors.raised },
  rowBody: { flex: 1, gap: spacing.xs },
  rowTitle: { color: colors.text, fontWeight: "600", fontSize: 17 },
  chevron: { color: colors.muted, fontSize: 25 },
});

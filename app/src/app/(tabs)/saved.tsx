import { router } from "expo-router";
import { Pressable, StyleSheet, Text } from "react-native";
import { Screen } from "../../components/Screen";
import { colors, touchMin } from "../../theme";

export default function SavedScreen() {
  return (
    <Screen inTab>
      <Text style={styles.copy}>Saving sellers is coming soon.</Text>
      <Pressable accessibilityRole="link" onPress={() => router.navigate("/discover")}
        style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
        <Text style={styles.label}>Browse sellers ›</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  copy: { color: colors.secondary, fontSize: 15, lineHeight: 22 },
  link: { alignSelf: "flex-start", minHeight: touchMin, justifyContent: "center" },
  label: { color: colors.gold, fontSize: 16, fontWeight: "600" },
  pressed: { opacity: 0.7 },
});

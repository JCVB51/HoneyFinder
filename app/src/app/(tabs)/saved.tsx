import { router } from "expo-router";
import { Image, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/Screen";
import { Action } from "../../components/Action";
import { colors, radii, spacing, typography } from "../../theme";

export default function SavedScreen() {
  return (
    <Screen inTab>
      <View style={styles.panel}>
        <Image
          accessible={false}
          source={require("../../../assets/navigation/saved.png")}
          style={styles.icon}
        />
        <Text style={styles.title}>Your saved list</Text>
        <Text style={styles.copy}>
          Saving sellers is planned for a later release. You can browse public
          profiles now.
        </Text>
        <Action
          label="Browse sellers"
          onPress={() => router.navigate("/discover")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: {
    padding: spacing.lg,
    gap: spacing.md,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  title: { ...typography.display, fontSize: 22, color: colors.text },
  icon: { width: 26, height: 26, tintColor: colors.muted },
  copy: { color: colors.secondary, fontSize: 15, lineHeight: 22 },
});

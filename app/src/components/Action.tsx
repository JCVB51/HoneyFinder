import { Pressable, StyleSheet, Text } from "react-native";
import { colors, radii, spacing, touchMin } from "../theme";

export function Action({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: {
    minHeight: touchMin,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.control,
    backgroundColor: colors.gold,
  },
  pressed: { backgroundColor: colors.goldPressed },
  label: { color: colors.background, fontSize: 15, fontWeight: "700" },
});

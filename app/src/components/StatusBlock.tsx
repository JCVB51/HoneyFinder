import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { colors, radii, spacing, touchMin, typography } from "../theme";

type Props = {
  loading?: boolean;
  error?: string | null;
  empty?: string | null;
  onRetry?: () => void;
  retryLabel?: string;
};

export function StatusBlock({
  loading,
  error,
  empty,
  onRetry,
  retryLabel = "Try again",
}: Props) {
  if (loading) {
    return (
      <View
        style={styles.block}
        accessibilityRole="progressbar"
        accessibilityLabel="Loading"
      >
        <ActivityIndicator color={colors.gold} size="large" />
        <Text style={styles.message}>Loading…</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.block, styles.error]} accessibilityRole="alert">
        <Text style={styles.title}>Unavailable</Text>
        <Text style={styles.message}>{error}</Text>
        {onRetry ? (
          <Pressable
            style={({ pressed }) => [
              styles.button,
              pressed && styles.buttonPressed,
            ]}
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel={retryLabel}
          >
            <Text style={styles.buttonLabel}>{retryLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  if (empty) {
    return (
      <View style={styles.block} accessibilityRole="text">
        <Text style={styles.message}>{empty}</Text>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.control,
    padding: spacing.lg,
    gap: spacing.md,
    alignItems: "center",
  },
  error: {
    borderColor: colors.danger,
  },
  title: {
    ...typography.display,
    color: colors.text,
    fontSize: 18,
  },
  message: {
    color: colors.secondary,
    textAlign: "center",
    lineHeight: 22,
  },
  button: {
    minHeight: touchMin,
    minWidth: 120,
    paddingHorizontal: spacing.lg,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.gold,
    borderRadius: radii.control,
  },
  buttonPressed: {
    backgroundColor: colors.goldPressed,
  },
  buttonLabel: {
    color: colors.background,
    fontWeight: "700",
  },
});

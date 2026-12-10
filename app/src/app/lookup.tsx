import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, TextInput } from "react-native";
import { Screen } from "../components/Screen";
import { Action } from "../components/Action";
import { colors, radii, spacing, touchMin, typography } from "../theme";

export default function LookupScreen() {
  const [code, setCode] = useState("");
  const [invalid, setInvalid] = useState(false);

  function lookup() {
    const value = code.trim();
    if (!value) {
      setInvalid(true);
      return;
    }
    router.push({ pathname: "/qr/[code]", params: { code: value } });
  }

  return (
    <Screen>
      <Text style={styles.heading}>Look up a honey label</Text>
      <Text style={styles.body}>
        Enter the public product code to view the seller’s origin and harvest
        notes.
      </Text>
      <Text style={styles.label}>Product code</Text>
      <TextInput
        accessibilityLabel="Public product code"
        style={styles.input}
        value={code}
        onChangeText={(value) => {
          setCode(value);
          setInvalid(false);
        }}
        placeholder="Enter code"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onSubmitEditing={lookup}
      />
      {invalid && (
        <Text accessibilityRole="alert" style={styles.error}>
          Enter a product code first.
        </Text>
      )}
      <Action label="Look up product" onPress={lookup} />
      <Text style={styles.note}>
        Camera scanning is planned for a later release.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.display, fontSize: 24, color: colors.text },
  body: { color: colors.secondary, fontSize: 15, lineHeight: 22 },
  label: { fontWeight: "600", fontSize: 14, color: colors.text },
  input: {
    color: colors.text,
    fontSize: 16,
    minHeight: touchMin,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.outline,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  note: { fontSize: 14, lineHeight: 20, color: colors.muted },
  error: { color: colors.danger },
});

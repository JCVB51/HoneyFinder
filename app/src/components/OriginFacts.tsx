import { StyleSheet, Text, View } from "react-native";
import { colors, radii, spacing, typography } from "../theme";

type Props = {
  disclaimer?: string | null;
  floralSource?: string | null;
  harvestNotes?: string | null;
  originNotes?: string | null;
  batchCode?: string | null;
};

function Fact({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value?.trim() || "Not provided by seller"}</Text>
    </View>
  );
}

export function OriginFacts({
  disclaimer,
  floralSource,
  harvestNotes,
  originNotes,
  batchCode,
}: Props) {
  return (
    <View style={styles.panel}>
      <Text style={styles.heading}>Origin details</Text>
      {disclaimer ? <Text style={styles.disclaimer}>{disclaimer}</Text> : null}
      <Fact label="Floral source" value={floralSource} />
      <Fact label="Harvest notes" value={harvestNotes} />
      <Fact label="Origin notes" value={originNotes} />
      <Fact label="Batch code" value={batchCode} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.panel,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radii.sharp,
    padding: spacing.lg,
    gap: spacing.md,
  },
  heading: {
    ...typography.display,
    color: colors.cream,
    fontSize: 18,
  },
  disclaimer: {
    ...typography.body,
    color: colors.textDim,
    fontSize: 13,
    lineHeight: 18,
  },
  fact: {
    gap: 2,
  },
  label: {
    ...typography.eyebrow,
    fontSize: 11,
  },
  value: {
    ...typography.body,
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
});

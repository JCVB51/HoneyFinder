import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from "react-native";
import { colors, radii, spacing, touchMin } from "../theme";

type Props = {
  title: string;
  detail?: string;
  icon?: ImageSourcePropType;
  onPress: () => void;
};

export function NavigationRow({ title, detail, icon, onPress }: Props) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      {icon && <View style={styles.iconBox}><Image accessible={false} source={icon} style={styles.icon} /></View>}
      <View style={styles.body}>
        <Text style={styles.title}>{title}</Text>
        {detail && <Text style={styles.detail}>{detail}</Text>}
      </View>
      <Text accessible={false} style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row", alignItems: "center", gap: spacing.md, minHeight: touchMin,
    paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  pressed: { backgroundColor: colors.raised },
  body: { flex: 1, gap: spacing.xs },
  iconBox: {
    width: 40, height: 44, borderRadius: radii.control, backgroundColor: colors.goldSurface,
    alignItems: "center", justifyContent: "center",
  },
  icon: { width: 20, height: 20, tintColor: colors.gold },
  title: { fontSize: 17, fontWeight: "600", color: colors.text },
  detail: { fontSize: 14, lineHeight: 20, color: colors.secondary },
  chevron: { fontSize: 24, color: colors.muted },
});

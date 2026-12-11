import { router } from "expo-router";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { NavigationRow } from "../../components/NavigationRow";
import { StatusBlock } from "../../components/StatusBlock";
import { useSavedSellers } from "../../saved-sellers";
import { colors, spacing, touchMin } from "../../theme";

export default function SavedScreen() {
  const { sellers, error, reload } = useSavedSellers();
  return (
    <SafeAreaView style={styles.screen} edges={["left", "right"]}>
      <FlatList
        data={sellers ?? undefined}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => (
          <NavigationRow
            title={item.name}
            detail={`ZIP ${item.zip}`}
            icon={require("../../../assets/navigation/saved.png")}
            onPress={() => router.push({ pathname: "/sellers/[id]", params: { id: item.id } })}
          />
        )}
        ListEmptyComponent={sellers === null ? (
          <StatusBlock loading={!error} error={error} onRetry={reload} />
        ) : (
          <View style={styles.empty}>
            <Text accessibilityRole="header" style={styles.title}>No saved sellers yet</Text>
            <Text style={styles.copy}>Tap Save on a seller’s profile to find it here.</Text>
            <Pressable accessibilityRole="link" onPress={() => router.navigate("/discover")}
              style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
              <Text style={styles.label}>Browse sellers ›</Text>
            </Pressable>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  empty: { gap: spacing.sm, paddingVertical: spacing.md },
  title: { color: colors.text, fontWeight: "600", fontSize: 18 },
  copy: { color: colors.secondary, fontSize: 15, lineHeight: 22 },
  link: { alignSelf: "flex-start", minHeight: touchMin, justifyContent: "center" },
  label: { color: colors.gold, fontSize: 16, fontWeight: "600" },
  pressed: { opacity: 0.7 },
});

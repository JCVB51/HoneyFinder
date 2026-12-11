import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { NavigationRow } from "../../components/NavigationRow";
import { Screen } from "../../components/Screen";
import { useMapSearch } from "../../map-search";
import { colors, typography } from "../../theme";

export default function HomeScreen() {
  const { recent, reopen } = useMapSearch();

  return (
    <Screen inTab>
      <Text accessibilityRole="header" style={styles.title}>Home</Text>
      <View style={styles.actions}>
        <NavigationRow title="Find a seller" detail="Browse the map or search by ZIP."
          icon={require("../../../assets/navigation/discover.png")} onPress={() => router.navigate("/discover")} />
        <NavigationRow title="Look up a product" detail="Enter the code on a honey label."
          icon={require("../../../assets/navigation/search.png")} onPress={() => router.navigate("/search")} />
      </View>
      {recent && (
        <View>
          <Text accessibilityRole="header" style={styles.section}>Recent searches</Text>
          <NavigationRow title={`ZIP ${recent.zip}`} detail={`${recent.radius} miles`}
            onPress={() => {
              reopen(recent);
              router.navigate("/discover");
            }} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.display, color: colors.text, fontSize: 30 },
  actions: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  section: { fontSize: 17, fontWeight: "600", color: colors.text },
});

import { Tabs } from "expo-router";
import { Image, StyleSheet, Text } from "react-native";
import { MapSearchProvider } from "../../map-search";
import { colors, typography } from "../../theme";

const icons = {
  index: require("../../../assets/navigation/home.png"),
  search: require("../../../assets/navigation/search.png"),
  discover: require("../../../assets/navigation/discover.png"),
  saved: require("../../../assets/navigation/saved.png"),
};

function Wordmark() {
  return (
    <Text accessibilityRole="header" style={styles.wordmark}>
      Honey<Text style={styles.wordmarkEnd}>Finder</Text>
    </Text>
  );
}

export default function TabLayout() {
  return <MapSearchProvider><TabNavigator /></MapSearchProvider>;
}

function TabNavigator() {
  return (
    <Tabs
      backBehavior="history"
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: colors.background },
        headerTitleStyle: styles.headerTitle,
        headerTitleAlign: "left",
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        tabBarHideOnKeyboard: true,
        tabBarIcon: ({ color }) => (
          <Image
            source={icons[route.name as keyof typeof icons]}
            style={[styles.icon, { tintColor: color }]}
          />
        ),
      })}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", headerTitle: Wordmark }}
      />
      <Tabs.Screen name="search" options={{ title: "Search" }} />
      <Tabs.Screen name="discover" options={{ title: "Discover", tabBarLabel: "Map" }} />
      <Tabs.Screen
        name="saved"
        options={{ title: "Saved" }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerTitle: { ...typography.display, fontSize: 24, color: colors.text },
  wordmark: {
    ...typography.display,
    fontSize: 23,
    color: colors.text,
    letterSpacing: -1,
  },
  wordmarkEnd: { color: colors.gold },
  icon: { width: 21, height: 21 },
});

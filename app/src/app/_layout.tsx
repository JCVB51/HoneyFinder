import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors } from "../theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.charcoal },
          headerTintColor: colors.gold,
          headerTitleStyle: {
            color: colors.cream,
            fontFamily: "sans-serif-condensed",
            fontWeight: "700",
          },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.black },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" options={{ title: "Discover", headerShown: false }} />
        <Stack.Screen name="sellers/[id]" options={{ title: "Seller" }} />
        <Stack.Screen name="products/[sellerId]/[slug]" options={{ title: "Product" }} />
        <Stack.Screen name="qr/[code]" options={{ title: "QR info" }} />
      </Stack>
    </SafeAreaProvider>
  );
}

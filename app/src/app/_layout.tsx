import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SavedSellersProvider } from "../saved-sellers";
import { colors } from "../theme";

export const unstable_settings = { anchor: "(tabs)" };

export default function RootLayout() {
  return <SavedSellersProvider><RootStack /></SavedSellersProvider>;
}

function RootStack() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.gold,
          headerTitleStyle: {
            color: colors.text,
            fontWeight: "700",
          },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{ title: "Home", headerShown: false }}
        />
        <Stack.Screen name="sellers/central-valley-apiary/reviews" options={{ title: "Reviews" }} />
        <Stack.Screen name="lookup" options={{ title: "Product lookup" }} />
        <Stack.Screen
          name="sellers/[id]"
          options={{ title: "Seller profile" }}
        />
        <Stack.Screen
          name="products/[sellerId]/[slug]"
          options={{ title: "Product" }}
        />
        <Stack.Screen name="qr/[code]" options={{ title: "QR info" }} />
      </Stack>
    </SafeAreaProvider>
  );
}

import { useEffect } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useFonts, Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from "@expo-google-fonts/geist";
import { Pacifico_400Regular } from "@expo-google-fonts/pacifico";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BasketProvider } from "@/state/basket";
import { FilterProvider } from "@/state/filters";
import { MenuProvider } from "@/state/menu";
import { font, ThemeProvider, useTheme } from "@/state/theme";
import { useOverTheAirUpdates } from "@/lib/updates";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Navigation() {
  const { theme } = useTheme();
  useEffect(() => { SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {}); }, [theme.bg]);
  useOverTheAirUpdates();
  const header = {
    headerStyle: { backgroundColor: theme.bg },
    headerTintColor: theme.ink,
    headerTitleStyle: { fontFamily: font.semibold, color: theme.ink },
    headerBackTitleStyle: { fontFamily: font.regular },
    headerShadowVisible: false,
    contentStyle: { backgroundColor: theme.bg },
  } as const;
  return (
    <>
      <StatusBar style={theme.dark ? "light" : "dark"} />
      <Stack screenOptions={header}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="dish/[id]" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="cart" options={{ title: "Корзина" }} />
        <Stack.Screen name="checkout" options={{ title: "Оформление" }} />
        <Stack.Screen name="success" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="filters" options={{ presentation: "formSheet", title: "Фильтры", sheetAllowedDetents: [0.75, 1], sheetGrabberVisible: true }} />
        <Stack.Screen name="theme" options={{ presentation: "formSheet", title: "Оформление приложения", sheetAllowedDetents: [0.5], sheetGrabberVisible: true }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Pacifico_400Regular });
  useEffect(() => { if (loaded || error) SplashScreen.hideAsync().catch(() => {}); }, [loaded, error]);
  if (!loaded && !error) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <MenuProvider>
          <BasketProvider>
            <FilterProvider>
              <Navigation />
            </FilterProvider>
          </BasketProvider>
        </MenuProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

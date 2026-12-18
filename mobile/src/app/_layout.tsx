import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { useFonts, Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold } from "@expo-google-fonts/geist";
import { Pacifico_400Regular } from "@expo-google-fonts/pacifico";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { BasketProvider } from "@/state/basket";
import { CheckoutDraftProvider } from "@/state/checkout-draft";
import { FilterProvider } from "@/state/filters";
import { MenuProvider } from "@/state/menu";
import { font, ThemeProvider, useTheme } from "@/state/theme";
import { restoreLanguage, t, useLanguage } from "@/state/language";
import { useOverTheAirUpdates } from "@/lib/updates";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Navigation() {
  const { theme } = useTheme();
  useLanguage();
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
        <Stack.Screen name="dish/[id]" options={{ presentation: "transparentModal", animation: "none", headerShown: false, contentStyle: { backgroundColor: "transparent" } }} />
        <Stack.Screen name="cart" options={{ title: t("Корзина", "Basket") }} />
        <Stack.Screen name="checkout" options={{ title: t("Оформление заказа", "Checkout") }} />
        <Stack.Screen name="success" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="filters" options={{ presentation: "transparentModal", animation: "fade", headerShown: false, contentStyle: { backgroundColor: "transparent" } }} />
        <Stack.Screen name="info" options={{ title: t("Доставка и оплата", "Delivery and payment") }} />
        <Stack.Screen name="theme" options={{ presentation: "formSheet", title: t("Оформление приложения", "App theme"), sheetAllowedDetents: [0.5], sheetGrabberVisible: true }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({ Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Pacifico_400Regular });
  const [languageReady, setLanguageReady] = useState(false);
  useEffect(() => { restoreLanguage().finally(() => setLanguageReady(true)); }, []);
  const ready = (loaded || !!error) && languageReady;
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <MenuProvider>
          <BasketProvider>
            <FilterProvider>
              <CheckoutDraftProvider>
                <Navigation />
              </CheckoutDraftProvider>
            </FilterProvider>
          </BasketProvider>
        </MenuProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

import { memo } from "react";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { menuAsset } from "@/lib/config";
import { moneyLabel, portionLabel } from "@/lib/format";
import { dishName, t, useLanguage, word } from "@/state/language";
import type { Product } from "@/lib/types";
import { useBasket } from "@/state/basket";
import { useFilters } from "@/state/filters";
import { font, radius, space, useTheme } from "@/state/theme";
import { DishPlaceholder } from "./dish-placeholder";
import { Icon } from "./icon";
import { T, tap } from "./kit";

export function variantsLine(product: Product, variants = product.variants) {
  if (product.variants.length < 2) return portionLabel(product.variants[0]?.portion ?? null);
  const names = variants.map(v => word(v.name));
  return names.length > 3 ? `${names.slice(0, 3).join(" · ")} · ${t("ещё", "+")} ${names.length - 3}` : names.join(" · ");
}
export function priceLine(product: Product, variants = product.variants) {
  const prices = variants.map(v => v.price_minor);
  const min = Math.min(...prices);
  return prices.some(p => p !== min) ? `${t("от", "from")} ${moneyLabel(min)}` : moneyLabel(min);
}

/** Same composition as the site's catalog card (components.css / design.css): text left, square photo right. */
export const DishCard = memo(function DishCard({ product }: { product: Product }) {
  useLanguage();
  const { theme } = useTheme();
  const router = useRouter();
  const basket = useBasket();
  const { width } = useWindowDimensions();
  const inBasket = basket.byProduct.get(product.id) ?? 0;
  const variants = useFilters().variantsOf(product);
  const single = product.variants.length === 1;
  const open = () => router.push({ pathname: "/dish/[id]", params: { id: product.id } });
  const name = dishName(product.id, product.name);
  const ingredients = product.ingredient_estimate?.items.map(word).join(", ");
  const names = variants.map(v => word(v.name));
  const summary = product.variants.length > 1
    ? [...names.slice(0, 3), ...(names.length > 3 ? [t(`ещё ${names.length - 3}`, `${names.length - 3} more`)] : [])].join(" · ")
    : ingredients ? ingredients[0].toLocaleUpperCase("ru") + ingredients.slice(1) : t("Состав уточняется", "Ingredients to be confirmed");
  const photo = Math.max(112, Math.min(160, width * 0.32));
  const image = product.image_small_url;
  return (
    <Pressable
      onPress={open} accessibilityRole="button" accessibilityLabel={`${t("Открыть блюдо: ", "Open dish: ")}${name}`}
      style={({ pressed }) => [styles.card, { columnGap: width <= 380 ? 14 : 20, backgroundColor: pressed ? theme.surfaceSunken : "transparent" }]}
    >
      {({ pressed }) => (
        <>
          <View style={styles.body}>
            <T weight="semibold" size={22} style={{ lineHeight: 27.5 }}>{name}</T>
            <T muted size={14} numberOfLines={2} style={{ lineHeight: 21 }}>{summary}</T>
            <View style={styles.priceRow}>
              <T weight="medium" size={20} style={{ lineHeight: 26 }}>{priceLine(product, variants)}</T>
              {inBasket > 0 ? (
                <View style={[styles.badge, { backgroundColor: theme.brandStrong }]} accessibilityLabel={`${t("В корзине: ", "In basket: ")}${inBasket}`}>
                  <T size={12} weight="semibold" style={{ color: theme.onBrand, lineHeight: 16 }}>{inBasket}</T>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button" hitSlop={4}
                accessibilityLabel={single ? `${t("Добавить в корзину: ", "Add to basket: ")}${name}` : `${t("Выбрать вариант: ", "Choose an option: ")}${name}`}
                onPress={() => { tap(); if (single) basket.add(product, product.variants[0]); else open(); }}
                style={({ pressed: own }) => [styles.add, {
                  backgroundColor: own ? theme.brandStrongPressed : pressed ? theme.brand : theme.brandSoft,
                  transform: [{ scale: own ? 0.97 : 1 }],
                }]}
              >
                {({ pressed: own }) => <Icon name="plus" size={20} strokeWidth={2.25} color={own ? theme.onBrand : pressed ? theme.onHero : theme.brandSoftInk} />}
              </Pressable>
            </View>
          </View>
          {image ? (
            <View style={[styles.photo, { width: photo, height: photo, backgroundColor: theme.surfaceSunken }]}>
              <Image source={menuAsset(image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityLabel={product.image_alt} />
            </View>
          ) : <DishPlaceholder product={product} width={photo} height={photo} radius={16} icon={Math.min(64, photo * 0.34)} />}
        </>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  // The pressed plate bleeds 16 px past the text column, as the site's hover plate does.
  card: { flexDirection: "row", alignItems: "center", paddingVertical: 20, marginHorizontal: -16, paddingHorizontal: 16, borderRadius: 32 },
  body: { flex: 1, gap: 6, minWidth: 0 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  badge: { borderRadius: 10, paddingHorizontal: 6 },
  add: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  photo: { borderRadius: 16, overflow: "hidden" },
});

import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { menuAsset } from "@/lib/config";
import { moneyLabel, portionLabel } from "@/lib/format";
import { dishName, t, useLanguage, word } from "@/state/language";
import type { Product } from "@/lib/types";
import { useBasket } from "@/state/basket";
import { useFilters } from "@/state/filters";
import { font, radius, space, useTheme } from "@/state/theme";
import { RoundButton, T } from "./kit";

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

export const DishCard = memo(function DishCard({ product }: { product: Product }) {
  useLanguage();
  const { theme } = useTheme();
  const router = useRouter();
  const basket = useBasket();
  const inBasket = basket.byProduct.get(product.id) ?? 0;
  const variants = useFilters().variantsOf(product);
  const single = variants.length === 1;
  const open = () => router.push({ pathname: "/dish/[id]", params: { id: product.id } });
  const composition = product.ingredient_estimate?.items.map(word).join(", ");
  const name = dishName(product.id, product.name);
  return (
    <Pressable
      onPress={open} accessibilityRole="button" accessibilityLabel={`${name}, ${priceLine(product, variants)}`}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? theme.surfaceSunken : "transparent" }]}
    >
      <View style={[styles.photo, { backgroundColor: theme.surfaceSunken }]}>
        {product.image_small_url ? (
          <Image source={menuAsset(product.image_small_url)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} accessibilityLabel={product.image_alt} />
        ) : (
          <T weight="semibold" size={28} muted style={{ fontFamily: font.script }}>{name.slice(0, 1)}</T>
        )}
        {inBasket > 0 && (
          <View style={[styles.badge, { backgroundColor: theme.brand }]}>
            <T size={13} weight="bold" style={{ color: "#fff" }}>{inBasket}</T>
          </View>
        )}
      </View>
      <View style={styles.body}>
        <T weight="semibold" size={17} numberOfLines={2}>{name}</T>
        <T muted size={14} numberOfLines={1}>{variantsLine(product, variants)}</T>
        {composition ? <T muted size={13} numberOfLines={2} style={{ marginTop: 2 }}>{composition}</T> : null}
        <View style={styles.footer}>
          <T weight="bold" size={16}>{priceLine(product, variants)}</T>
          <RoundButton
            icon="plus" filled size={36}
            label={single ? `${t("Добавить в корзину", "Add to basket")}: ${name}` : `${t("Выбрать вариант", "Choose an option")}: ${name}`}
            onPress={() => (single ? basket.add(product, variants[0]) : open())}
          />
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { flexDirection: "row", gap: space[4], padding: space[3], borderRadius: radius.xl },
  photo: { width: 112, height: 112, borderRadius: radius.lg, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 6, left: 6, minWidth: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  body: { flex: 1, gap: 2 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: "auto", paddingTop: space[2] },
});

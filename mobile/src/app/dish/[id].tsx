import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Keyboard, PanResponder, Platform, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { menuAsset } from "@/lib/config";
import { allergenNames, moneyLabel, portionLabel } from "@/lib/format";
import { dishDescription, dishName, t, useLanguage, word } from "@/state/language";
import { itemKey, useBasket } from "@/state/basket";
import { useFilters } from "@/state/filters";
import { useMenu } from "@/state/menu";
import { font, radius, space, useTheme } from "@/state/theme";
import { DishPlaceholder } from "@/ui/dish-placeholder";
import { SavedNote } from "@/ui/saved-note";
import { Icon } from "@/ui/icon";
import { Button, Choice, RoundButton, SectionTitle, Stepper, T, tap } from "@/ui/kit";

export default function Dish() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useLanguage();
  const { theme } = useTheme();
  const { state } = useMenu();
  const basket = useBasket();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const product = state.status === "ready" ? state.menu.products.find(p => p.id === id) : undefined;
  const { variantsOf } = useFilters();
  // With diet filters on, the first fitting variant is preselected (others stay available).
  const countOf = (variantId: string) => basket.items.filter(i => i.variant_id === variantId).reduce((sum, i) => sum + i.quantity, 0);
  // As on the site: open on the variant already in the basket, else the first one that fits the filters.
  const [variantId, setVariantId] = useState(product ? (product.variants.find(v => countOf(v.id) > 0) ?? variantsOf(product)[0])?.id : undefined);
  const [quantity, setQuantity] = useState(() => Math.max(1, variantId ? countOf(variantId) : 0));
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const { height, width } = useWindowDimensions();

  // Bottom sheet like the site's phone layout: up to 92% of the screen, closes by the backdrop, the cross or a swipe down.
  const slide = useRef(new Animated.Value(0)).current;
  const drag = useRef(new Animated.Value(0)).current;
  const closing = useRef(false);
  const atTop = useRef(true);
  useEffect(() => {
    Animated.timing(slide, { toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [slide]);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Keyboard.dismiss();
    Animated.timing(slide, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => router.back());
  };
  const closeRef = useRef(close);
  closeRef.current = close;
  const pan = useRef(PanResponder.create({
    // Take the gesture only when the content is scrolled to the top and the finger moves down.
    onMoveShouldSetPanResponderCapture: (_, g) => atTop.current && g.dy > 8 && Math.abs(g.dy) > Math.abs(g.dx) * 1.5,
    onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 120 || g.vy > 0.9) closeRef.current();
      else Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
    },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
  })).current;
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow", e => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide", () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  if (!product || state.status !== "ready") {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <T>{t("Блюдо не найдено", "Dish not found")}</T>
        <Button label={t("К меню", "Back to menu")} variant="outline" onPress={() => router.back()} />
      </View>
    );
  }
  const variant = product.variants.find(v => v.id === variantId) ?? product.variants[0];
  const allergenText = (v: typeof variant) => {
    const names = allergenNames(v, state.menu);
    return t("Аллергены: ", "Allergens: ") + (names.join(", ") || t("состав нужно уточнить", "ingredients to be confirmed"));
  };
  const image = product.image_url ?? product.image_small_url;
  const name = dishName(product.id, product.name);
  const description = dishDescription(product);
  const inBasket = countOf(variant.id);
  const chooseVariant = (id: string) => { setVariantId(id); setNotes(""); setNotesOpen(false); setQuantity(Math.max(1, countOf(id))); };
  // Requests can only go with portions being added; the ones already in the basket are edited in the basket.
  const notesLocked = inBasket > 0 && quantity <= inBasket;
  // Same small counter as on the site (.cart-badge): theme brand-strong, under the price, level with the portion.
  const price = (v: typeof variant, size: number) => {
    const count = countOf(v.id);
    return (
      <View style={styles.priceRow}>
        <T weight="bold" size={size}>{moneyLabel(v.price_minor)}</T>
        {count ? (
          <View style={[styles.badge, { backgroundColor: theme.brandStrong }]} accessibilityLabel={`${t("В корзине: ", "In basket: ")}${count}`}>
            <T size={12} weight="semibold" style={{ color: theme.onBrand, lineHeight: 16 }}>{count}</T>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.overlay, opacity: slide }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t("Закрыть", "Close")} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal {...pan.panHandlers}
        style={[styles.sheet, {
          backgroundColor: theme.surface, maxHeight: (height - keyboard) * 0.92, marginBottom: keyboard,
          transform: [{ translateY: Animated.add(slide.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }), drag) }],
        }]}
      >
      <ScrollView
        style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled" scrollEventThrottle={16}
        onScroll={e => { atTop.current = e.nativeEvent.contentOffset.y <= 0; }}
      >
        {image ? (
          <View style={[styles.photo, { backgroundColor: theme.surfaceSunken }]}>
            <Image source={menuAsset(image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessibilityLabel={product.image_alt} />
          </View>
        ) : <DishPlaceholder product={product} width={width} height={width * 10 / 16} radius={0} icon={88} />}
        <View style={[styles.handle, { backgroundColor: "rgba(0,0,0,0.25)" }]} />
        <View style={styles.close}>
          <RoundButton icon="close" tone="raised" size={44} label={t("Закрыть", "Close")} onPress={close} />
        </View>

        <View style={styles.content}>
          <T weight="bold" size={28} style={{ lineHeight: 34 }}>{name}</T>
          {description ? <T muted size={16}>{description}</T> : null}
          {product.variants.length === 1 && product.ingredient_estimate?.items.length ? (
            <T size={15} muted>
              <T size={15} weight="semibold">{t("Состав:", "Ingredients:")} </T>
              {product.ingredient_estimate.items.map(word).join(", ")}
            </T>
          ) : null}

          {product.variants.length > 1 ? (
            <View accessibilityRole="radiogroup" style={{ marginTop: space[3] }}>
              <SectionTitle>{t("Выберите вариант", "Choose an option")}</SectionTitle>
              <View style={{ gap: space[2] }}>
                {product.variants.map(v => (
                  <Choice key={v.id} selected={v.id === variant.id} onPress={() => chooseVariant(v.id)} label={`${word(v.name)}, ${moneyLabel(v.price_minor)}`}>
                    <View style={styles.variantRow}>
                      <View style={{ flex: 1 }}>
                        <T weight="bold" size={17}>{word(v.name)}</T>
                        <T muted size={14} weight="semibold">{portionLabel(v.portion)}</T>
                      </View>
                      {price(v, 17)}
                    </View>
                    <T muted size={12} style={{ lineHeight: 18, marginTop: 6 }}>{allergenText(v)}</T>
                  </Choice>
                ))}
              </View>
            </View>
          ) : (
            // Site: the single variant is a list row with a line on top (base.css li), separating it from «Состав».
            <View style={{ borderTopWidth: 1, borderTopColor: theme.line, paddingTop: space[3], marginTop: space[3] }}>
              <View style={styles.variantRow}>
                <View style={{ flex: 1 }}>
                  <T weight="bold" size={18}>{word(variant.name)}</T>
                  <T muted size={14} weight="semibold">{portionLabel(variant.portion)}</T>
                </View>
                {price(variant, 18)}
              </View>
              <T muted size={12} style={{ lineHeight: 18, marginTop: 6 }}>{allergenText(variant)}</T>
            </View>
          )}

          <View>
            <T size={12} muted>{t("Оценка по типовому рецепту, не подтверждена кухней. При аллергии уточните у повара.", "Estimated from a typical recipe, not confirmed by the kitchen. If you have an allergy, check with the cook.")}</T>
          </View>

          {basket.items.filter(i => i.variant_id === variant.id && i.notes).map(i => (
            <SavedNote key={itemKey(i)} item={i} portions={i.quantity < inBasket ? i.quantity : undefined} onSave={value => basket.setNotes(itemKey(i), value)} />
          ))}
          {notesLocked ? (
            <T muted size={13} style={{ lineHeight: 19 }}>{t("Чтобы добавить порции с другим пожеланием, увеличьте количество.", "To add portions with another request, increase the quantity.")}</T>
          ) : notesOpen ? (
            <TextInput
              value={notes} onChangeText={setNotes} maxLength={300} multiline autoFocus
              placeholder={t("Например, соус отдельно", "For example, sauce on the side")} placeholderTextColor={theme.inkMuted}
              accessibilityLabel={t("Пожелания к блюду", "Dish requests")}
              style={[styles.notes, { color: theme.ink, borderColor: theme.line, backgroundColor: theme.surface, fontFamily: font.regular }]}
            />
          ) : (
            <Pressable accessibilityRole="button" onPress={() => { tap(); setNotesOpen(true); }} style={styles.addNote}>
              <Icon name="note" color={theme.inkMuted} size={18} />
              <T muted size={15} weight="medium">{t("Добавить пожелание к блюду", "Add a request for this dish")}</T>
            </Pressable>
          )}
          {inBasket > 0 && quantity > inBasket ? (
            <T muted size={13} style={{ lineHeight: 19 }}>{t("Пожелания относятся только к добавляемым порциям.", "Requests apply only to the portions you are adding.")}</T>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: keyboard ? space[3] : Math.max(insets.bottom, space[3]), backgroundColor: theme.surface, borderTopColor: theme.line }]}>
        {/* Already in the basket: (−) can go down to 0, and the button then removes the dish. */}
        <Stepper large value={quantity} min={inBasket ? 0 : 1} label={name} onChange={d => setQuantity(q => Math.max(inBasket ? 0 : 1, Math.min(99, q + d)))} />
        <Button
          style={{ flex: 1 }}
          label={quantity === 0
            ? t("Удалить из корзины", "Remove from basket")
            : `${inBasket ? t("Сохранить", "Save") : t("В корзину", "Add to basket")} · ${moneyLabel(variant.price_minor * quantity)}`}
          onPress={() => { basket.setVariantQuantity(product, variant, quantity, notesLocked ? "" : notes); close(); }}
        />
      </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space[4] },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: 22, borderTopRightRadius: 22, overflow: "hidden" },
  handle: { position: "absolute", top: 8, alignSelf: "center", width: 40, height: 5, borderRadius: 3 },
  photo: { width: "100%", aspectRatio: 16 / 10, overflow: "hidden" },
  close: { position: "absolute", top: space[4], right: space[4] },
  content: { padding: space[5], gap: space[3] },
  variantRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: space[3] },
  priceRow: { alignItems: "flex-end", gap: 2, alignSelf: "flex-start" },
  badge: { borderRadius: 10, paddingHorizontal: 6, minWidth: 16, alignItems: "center" },
  addNote: { flexDirection: "row", alignItems: "center", gap: space[2], paddingVertical: space[2] },
  notes: { minHeight: 80, borderWidth: 1, borderRadius: radius.md, padding: space[3], fontSize: 16, textAlignVertical: "top" },
  bottom: { flexDirection: "row", alignItems: "center", gap: space[3], paddingHorizontal: space[4], paddingTop: space[3], borderTopWidth: StyleSheet.hairlineWidth },
});

import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { menuAsset } from "@/lib/config";
import { allergenNames, moneyLabel, portionLabel } from "@/lib/format";
import { useBasket } from "@/state/basket";
import { useFilters } from "@/state/filters";
import { useMenu } from "@/state/menu";
import { font, radius, space, useTheme } from "@/state/theme";
import { Icon } from "@/ui/icon";
import { Button, Choice, RoundButton, SectionTitle, Stepper, T, tap } from "@/ui/kit";

export default function Dish() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { theme } = useTheme();
  const { state } = useMenu();
  const basket = useBasket();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const product = state.status === "ready" ? state.menu.products.find(p => p.id === id) : undefined;
  const { variantsOf } = useFilters();
  // With diet filters on, the first fitting variant is preselected (others stay available).
  const [variantId, setVariantId] = useState(product ? variantsOf(product)[0]?.id : undefined);
  const [quantity, setQuantity] = useState(1);
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState("");

  if (!product || state.status !== "ready") {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg }]}>
        <T>Блюдо не найдено</T>
        <Button label="К меню" variant="outline" onPress={() => router.back()} />
      </View>
    );
  }
  const variant = product.variants.find(v => v.id === variantId) ?? product.variants[0];
  const allergens = allergenNames(variant, state.menu);
  const image = product.image_url ?? product.image_small_url;

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 + insets.bottom }} keyboardShouldPersistTaps="handled">
        <View style={[styles.photo, { backgroundColor: theme.surfaceSunken }]}>
          {image ? <Image source={menuAsset(image)} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} accessibilityLabel={product.image_alt} /> : null}
        </View>
        <View style={styles.close}>
          <RoundButton icon="close" label="Закрыть" onPress={() => router.back()} />
        </View>

        <View style={styles.content}>
          <T weight="bold" size={28} style={{ lineHeight: 34 }}>{product.name}</T>
          {product.description ? <T muted size={16}>{product.description}</T> : null}
          {product.ingredient_estimate?.items.length ? (
            <T size={15} muted>
              <T size={15} weight="semibold">Состав: </T>
              {product.ingredient_estimate.items.join(", ")}
            </T>
          ) : null}

          {product.variants.length > 1 ? (
            <View accessibilityRole="radiogroup" style={{ marginTop: space[3] }}>
              <SectionTitle>Вариант</SectionTitle>
              <View style={{ gap: space[2] }}>
                {product.variants.map(v => (
                  <Choice key={v.id} selected={v.id === variant.id} onPress={() => setVariantId(v.id)} label={`${v.name}, ${moneyLabel(v.price_minor)}`}>
                    <View style={styles.variantRow}>
                      <View style={{ flex: 1 }}>
                        <T weight="bold" size={17}>{v.name}</T>
                        <T muted size={14} weight="semibold">{portionLabel(v.portion)}</T>
                      </View>
                      <T weight="bold" size={17}>{moneyLabel(v.price_minor)}</T>
                    </View>
                  </Choice>
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.variantRow}>
              <T weight="bold" size={18}>{moneyLabel(variant.price_minor)}</T>
              <T muted size={14} weight="semibold">{portionLabel(variant.portion)}</T>
            </View>
          )}

          <View style={[styles.allergens, { backgroundColor: theme.surfaceSunken }]}>
            <T size={14} muted>
              <T size={14} weight="semibold" muted>Аллергены: </T>
              {allergens.length ? allergens.join(", ") : "состав нужно уточнить"}
            </T>
            <T size={12} muted style={{ marginTop: 4 }}>Оценка по типовому рецепту, не подтверждена кухней. При аллергии уточните у повара.</T>
          </View>

          {notesOpen ? (
            <TextInput
              value={notes} onChangeText={setNotes} maxLength={300} multiline autoFocus
              placeholder="Например: без лука, сметану отдельно" placeholderTextColor={theme.inkMuted}
              accessibilityLabel="Пожелание к блюду"
              style={[styles.notes, { color: theme.ink, borderColor: theme.line, backgroundColor: theme.surface, fontFamily: font.regular }]}
            />
          ) : (
            <Pressable accessibilityRole="button" onPress={() => { tap(); setNotesOpen(true); }} style={styles.addNote}>
              <Icon name="note" color={theme.inkMuted} size={18} />
              <T muted size={15} weight="medium">Добавить пожелание к блюду</T>
            </Pressable>
          )}
        </View>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, space[3]), backgroundColor: theme.bg, borderTopColor: theme.line }]}>
        <Stepper value={quantity} min={1} label={product.name} onChange={d => setQuantity(q => Math.max(1, Math.min(99, q + d)))} />
        <Button
          style={{ flex: 1 }}
          label={`В корзину · ${moneyLabel(variant.price_minor * quantity)}`}
          onPress={() => { basket.add(product, variant, quantity, notes); router.back(); }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space[4] },
  photo: { width: "100%", aspectRatio: 16 / 10, overflow: "hidden" },
  close: { position: "absolute", top: space[4], right: space[4] },
  content: { padding: space[5], gap: space[3] },
  variantRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[3] },
  allergens: { borderRadius: radius.md, padding: space[3], marginTop: space[2] },
  addNote: { flexDirection: "row", alignItems: "center", gap: space[2], paddingVertical: space[2] },
  notes: { minHeight: 80, borderWidth: 1, borderRadius: radius.md, padding: space[3], fontSize: 16, textAlignVertical: "top" },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", alignItems: "center", gap: space[3], paddingHorizontal: space[4], paddingTop: space[3], borderTopWidth: StyleSheet.hairlineWidth },
});

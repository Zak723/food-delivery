import { useCallback, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, SectionList, StyleSheet, TextInput, View, useWindowDimensions, type ListViewToken, type ScrollViewInstance } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { menuAsset } from "@/lib/config";
import { searchProducts } from "@/lib/search";
import type { Product } from "@/lib/types";
import { useMenu } from "@/state/menu";
import { font, radius, space, useTheme } from "@/state/theme";
import { CartBar } from "@/ui/cart-bar";
import { DishCard } from "@/ui/dish-card";
import { Icon } from "@/ui/icon";
import { Button, T, tap } from "@/ui/kit";
import { StitchBorder } from "@/ui/ornament";

export default function Catalog() {
  const { theme } = useTheme();
  const { state, reload } = useMenu();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const list = useRef<SectionList<Product>>(null);
  const chips = useRef<ScrollViewInstance>(null);
  const chipX = useRef(new Map<string, number>());
  const pending = useRef<number | null>(null);

  const sections = useMemo(() => {
    if (state.status !== "ready") return [];
    const products = searchProducts(state.menu.products, query);
    return state.menu.categories
      .map(category => ({ category, data: products.filter(p => p.category_ids[0] === category.id) }))
      .filter(section => section.data.length);
  }, [state, query]);

  const onViewable = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems.find(v => v.section)?.section as { category: { id: string } } | undefined;
    if (!first) return;
    setActive(current => {
      if (current !== first.category.id) {
        const x = chipX.current.get(first.category.id);
        if (x !== undefined) chips.current?.scrollTo({ x: Math.max(0, x - space[4]), animated: true });
      }
      return first.category.id;
    });
  }).current;

  const jump = useCallback((id: string) => {
    const index = sections.findIndex(s => s.category.id === id);
    if (index < 0) return;
    tap();
    setActive(id);
    pending.current = index;
    list.current?.scrollToLocation({ sectionIndex: index, itemIndex: 0, viewOffset: 48, animated: true });
  }, [sections]);

  if (state.status === "loading") {
    return <View style={[styles.center, { backgroundColor: theme.bg }]}><ActivityIndicator color={theme.brand} /></View>;
  }
  if (state.status === "error") {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg, padding: space[5], gap: space[4] }]}>
        <T weight="semibold" size={20} style={{ textAlign: "center" }}>Не удалось загрузить меню</T>
        <T muted style={{ textAlign: "center" }}>Проверьте подключение к интернету.</T>
        <Button label="Повторить" onPress={reload} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ paddingTop: insets.top, backgroundColor: theme.bg, zIndex: 1 }}>
        <View style={styles.topRow}>
          <T size={26} style={{ fontFamily: font.script, color: theme.brand, lineHeight: 40, flex: 1 }} numberOfLines={1}>Славянская кухня</T>
          <Pressable
            accessibilityRole="button" accessibilityLabel="Сменить оформление" hitSlop={8}
            onPress={() => { tap(); router.push("/theme"); }}
            style={[styles.swatch, { borderColor: theme.line }]}
          >
            <View style={[styles.swatchHalf, { backgroundColor: theme.ornament1 }]} />
            <View style={[styles.swatchHalf, { backgroundColor: theme.ornament2 }]} />
          </Pressable>
        </View>
        <View style={[styles.search, { backgroundColor: theme.surfaceSunken }]}>
          <Icon name="search" color={theme.inkMuted} size={18} />
          <TextInput
            value={query} onChangeText={setQuery} placeholder="Борщ, блины, пельмени…" placeholderTextColor={theme.inkMuted}
            style={[styles.searchInput, { color: theme.ink, fontFamily: font.regular }]} returnKeyType="search" clearButtonMode="while-editing"
            accessibilityLabel="Поиск по меню" autoCorrect={false}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Очистить поиск" onPress={() => setQuery("")} hitSlop={10}>
              <Icon name="close" color={theme.inkMuted} size={18} />
            </Pressable>
          ) : null}
        </View>
        <ScrollView ref={chips} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {sections.map(({ category }) => {
            const selected = (active ?? sections[0]?.category.id) === category.id;
            return (
              <Pressable
                key={category.id} onLayout={e => chipX.current.set(category.id, e.nativeEvent.layout.x)}
                accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => jump(category.id)}
                style={[styles.chip, { backgroundColor: selected ? theme.ink : theme.surface, borderColor: selected ? theme.ink : theme.line }]}
              >
                <Image source={menuAsset(category.icon_svg)} style={{ width: 18, height: 18 }} tintColor={selected ? theme.bg : theme.ink} />
                <T size={15} weight="medium" style={{ color: selected ? theme.bg : theme.ink }}>{category.name}</T>
              </Pressable>
            );
          })}
        </ScrollView>
        <StitchBorder width={width} />
      </View>

      <SectionList
        ref={list}
        sections={sections}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <DishCard product={item} />}
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, { backgroundColor: theme.bg }]}>
            <T weight="bold" size={22}>{section.category.name}</T>
          </View>
        )}
        stickySectionHeadersEnabled={false}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
        contentContainerStyle={{ paddingHorizontal: space[2], paddingBottom: 120 + insets.bottom }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onScrollToIndexFailed={info => {
          // The target section is not rendered yet: jump close to it, then retry once it has rendered.
          list.current?.getScrollResponder()?.scrollTo({ y: info.averageItemLength * info.index, animated: false });
          const target = pending.current;
          setTimeout(() => { if (target !== null) list.current?.scrollToLocation({ sectionIndex: target, itemIndex: 0, viewOffset: 48, animated: true }); }, 120);
        }}
        ListHeaderComponent={state.stale ? (
          <Pressable onPress={reload} style={[styles.notice, { backgroundColor: theme.brandSoft }]}>
            <T size={14} style={{ color: theme.brandSoftInk }}>Показано сохранённое меню. Нажмите, чтобы обновить.</T>
          </Pressable>
        ) : undefined}
        ListEmptyComponent={
          <View style={{ padding: space[6], alignItems: "center", gap: space[2] }}>
            <T weight="semibold" size={18}>Ничего не нашлось</T>
            <T muted style={{ textAlign: "center" }}>Попробуйте другое название блюда или ингредиент.</T>
          </View>
        }
      />
      <CartBar />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  topRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: space[4], paddingTop: space[2], gap: space[3] },
  swatch: { width: 32, height: 32, borderRadius: 16, overflow: "hidden", flexDirection: "row", borderWidth: 2, transform: [{ rotate: "45deg" }] },
  swatchHalf: { flex: 1 },
  search: { flexDirection: "row", alignItems: "center", gap: space[2], marginHorizontal: space[4], marginTop: space[3], borderRadius: radius.pill, paddingHorizontal: space[4], height: 44 },
  searchInput: { flex: 1, fontSize: 16, height: 44 },
  chips: { gap: space[2], paddingHorizontal: space[4], paddingVertical: space[3] },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1 },
  sectionHeader: { paddingHorizontal: space[3], paddingTop: space[5], paddingBottom: space[1] },
  notice: { margin: space[3], padding: space[3], borderRadius: radius.md },
});

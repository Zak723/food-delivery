import { useCallback, useMemo, useRef, useState } from "react";
import { Animated, Easing, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { ActivityIndicator, Pressable, ScrollView, SectionList, StyleSheet, TextInput, View, useWindowDimensions, type ListViewToken, type ScrollViewInstance } from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { menuAsset } from "@/lib/config";
import { searchIndex, searchProducts } from "@/lib/search";
import { languages, setLanguage, t, useLanguage, word } from "@/state/language";
import type { Product } from "@/lib/types";
import { useFilters } from "@/state/filters";
import { useMenu } from "@/state/menu";
import { font, radius, space, useTheme } from "@/state/theme";
import { CartBar } from "@/ui/cart-bar";
import { DishCard } from "@/ui/dish-card";
import { Icon } from "@/ui/icon";
import { Button, T, tap } from "@/ui/kit";
import { Ornament } from "@/ui/ornament";

export default function Catalog() {
  const language = useLanguage();
  const { theme } = useTheme();
  const { state, reload } = useMenu();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState("");
  const filters = useFilters();
  const [active, setActive] = useState<string | null>(null);
  const list = useRef<SectionList<Product>>(null);
  const chips = useRef<ScrollViewInstance>(null);
  const chipX = useRef(new Map<string, number>());
  const pending = useRef<number | null>(null);
  const jumpUntil = useRef(0);

  // Header on scroll, as on the site (assets/hooks/use-header.ts): the title row hides after 8 px of scrolling
  // down and comes back on any 8 px scroll up or near the top; search and categories always stay.
  const headerHeight = useRef(0);
  const shown = useRef(new Animated.Value(1)).current;
  const scrollState = useRef({ visible: true, lastY: 0, direction: 0, travel: 0 });
  const [measured, setMeasured] = useState(0);
  /** Height of the screen area below the status bar. */
  const [areaHeight, setAreaHeight] = useState(0);
  const showHeader = useCallback((visible: boolean) => {
    if (scrollState.current.visible === visible) return;
    scrollState.current.visible = visible;
    Animated.timing(shown, { toValue: visible ? 1 : 0, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [shown]);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const y = Math.max(0, Math.min(contentOffset.y, contentSize.height - layoutMeasurement.height));
    const state = scrollState.current;
    const delta = y - state.lastY;
    state.lastY = y;
    if (y <= headerHeight.current) { showHeader(true); state.direction = 0; state.travel = 0; return; }
    if (Math.abs(delta) < 1) return;
    if (state.direction !== Math.sign(delta)) { state.direction = Math.sign(delta); state.travel = 0; }
    state.travel += Math.abs(delta);
    if (state.travel >= 8) { showHeader(state.direction < 0); state.travel = 0; }
  }, [showHeader]);

  const index = useMemo(() => (state.status === "ready" ? searchIndex(state.menu) : new Map()), [state, language]);
  const sections = useMemo(() => {
    if (state.status !== "ready") return [];
    const fitting = filters.fitting;
    const products = searchProducts(state.menu.products, query, index).filter(p => !fitting || fitting.has(p.id));
    // With a query, results keep the search ranking in one list, like the site.
    if (query.trim()) return products.length ? [{ category: { id: "results", name: t("Результаты поиска", "Search results"), icon_svg: "" }, data: products }] : [];
    return state.menu.categories
      .map(category => ({ category, data: products.filter(p => p.category_ids[0] === category.id) }))
      .filter(section => section.data.length);
  }, [state, query, filters.fitting, index, language]);

  const onViewable = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems.find(v => v.section)?.section as { category: { id: string } } | undefined;
    // A category tap scrolls the list; keep the tapped chip until that scroll settles.
    if (!first || Date.now() < jumpUntil.current) return;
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
    jumpUntil.current = Date.now() + 900;
    pending.current = index;
    list.current?.scrollToLocation({ sectionIndex: index, itemIndex: 0, viewOffset: 0, animated: true });
  }, [sections]);

  if (state.status === "loading") {
    return <View style={[styles.center, { backgroundColor: theme.bg }]}><ActivityIndicator color={theme.brand} /></View>;
  }
  if (state.status === "error") {
    return (
      <View style={[styles.center, { backgroundColor: theme.bg, padding: space[5], gap: space[4] }]}>
        <T weight="semibold" size={20} style={{ textAlign: "center" }}>{t("Не удалось загрузить меню", "The menu could not be loaded")}</T>
        <T muted style={{ textAlign: "center" }}>{t("Проверьте подключение к интернету.", "Check your internet connection.")}</T>
        <Button label={t("Повторить", "Try again")} onPress={reload} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      {/* Like the site's sticky header: on scroll down the title row slides up out of view, search and
          categories stay. The top block and the list move together and the list never changes size, so
          the scroll position stays steady. */}
      <View style={{ flex: 1, marginTop: insets.top, overflow: "hidden" }} onLayout={e => setAreaHeight(Math.round(e.nativeEvent.layout.height))}>
      <Animated.View style={{
        height: areaHeight ? areaHeight + measured : "100%",
        transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-measured, 0] }) }],
      }}>
      <View style={{ backgroundColor: theme.bg, zIndex: 2 }}>
        <Animated.View style={{ opacity: shown }}>
        <View style={styles.topRow} onLayout={e => {
          const h = Math.round(e.nativeEvent.layout.height);
          if (h && h !== headerHeight.current) { headerHeight.current = h; setMeasured(h); }
        }}>
          <View style={{ flex: 1 }}>
            <T size={26} style={{ fontFamily: font.script, color: theme.brand, lineHeight: 38 }} numberOfLines={1} adjustsFontSizeToFit>{t("Славянская кухня", "Slavic cuisine")}</T>
            <T size={13} muted weight="medium" style={{ marginTop: -4 }}>{t("от Инны Высочин", "by Inna Vysochin")}</T>
          </View>
          <View style={{ alignItems: "flex-end", gap: space[2] }}>
          <View style={{ flexDirection: "row", gap: space[2] }}>
          <Pressable
            accessibilityRole="button" accessibilityLabel={t("Доставка и оплата", "Delivery and payment")} hitSlop={8}
            onPress={() => { tap(); router.push("/info"); }}
            style={({ pressed }) => [styles.iconButton, { backgroundColor: pressed ? theme.surfaceSunken : theme.surface, borderWidth: 1, borderColor: theme.lineStrong }]}
          >
            <Icon name="info" color={theme.ink} size={20} />
          </Pressable>
          <Pressable
            accessibilityRole="button" accessibilityLabel={t("Сменить оформление", "Change theme")} hitSlop={8}
            onPress={() => { tap(); router.push("/theme"); }}
            style={[styles.swatch, { borderColor: theme.lineStrong }]}
          >
            <View style={[styles.swatchHalf, { backgroundColor: theme.ornament1 }]} />
            <View style={[styles.swatchHalf, { backgroundColor: theme.ornament2 }]} />
          </Pressable>
          </View>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("Язык приложения", "App language")} style={[styles.languages, { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.lineStrong }]}>
            {languages.map(item => {
              const on = item.id === language;
              return (
                <Pressable key={item.id} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={item.name}
                  onPress={() => { tap(); setLanguage(item.id); }} hitSlop={4}
                  style={[styles.language, on && { backgroundColor: theme.selectSoft }]}>
                  <T size={13} weight="semibold" muted={!on} style={on ? { color: theme.selectSoftInk } : undefined}>{item.label}</T>
                </Pressable>
              );
            })}
          </View>
          </View>

        </View>
        </Animated.View>
        <View style={styles.searchRow}>
        <View style={[styles.search, { backgroundColor: theme.surfaceSunken }]}>
          <Icon name="search" color={theme.inkMuted} size={18} />
          <TextInput
            value={query} onChangeText={setQuery} placeholder={t("Найти самое вкусное", "Find something tasty")} placeholderTextColor={theme.inkMuted}
            style={[styles.searchInput, { color: theme.ink, fontFamily: font.regular }]} returnKeyType="search" clearButtonMode="while-editing"
            accessibilityLabel={t("Поиск блюда", "Search dishes")} autoCorrect={false}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t("Очистить поиск", "Clear search")} onPress={() => setQuery("")} hitSlop={10}>
              <Icon name="close" color={theme.inkMuted} size={18} />
            </Pressable>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button" hitSlop={4}
          accessibilityLabel={filters.selected.size ? `${t("Фильтры, выбрано", "Filters, selected")}: ${filters.selected.size}` : t("Фильтры", "Filters")}
          onPress={() => { tap(); router.push("/filters"); }}
          style={[styles.filterButton, {
            backgroundColor: filters.selected.size ? theme.brandSoft : theme.surface,
            borderColor: filters.selected.size ? theme.brandSoftInk : theme.lineStrong,
          }]}
        >
          <Icon name="sliders" color={filters.selected.size ? theme.brandSoftInk : theme.ink} size={20} />
          {filters.selected.size ? (
            <View style={[styles.filterCount, { backgroundColor: theme.brandSoftInk }]}>
              <T size={12} weight="bold" style={{ color: theme.brandSoft, lineHeight: 16 }}>{filters.selected.size}</T>
            </View>
          ) : null}
        </Pressable>
        </View>
        {!query.trim() ? <ScrollView ref={chips} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {sections.map(({ category }) => {
            const selected = (active ?? sections[0]?.category.id) === category.id;
            return (
              <Pressable
                key={category.id} onLayout={e => chipX.current.set(category.id, e.nativeEvent.layout.x)}
                accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => jump(category.id)}
                style={[styles.chip, { backgroundColor: selected ? theme.ink : theme.surface, borderColor: selected ? theme.ink : theme.line }]}
              >
                <Image source={menuAsset(category.icon_svg)} style={{ width: 18, height: 18 }} tintColor={selected ? theme.bg : theme.ink} />
                <T size={15} weight="medium" style={{ color: selected ? theme.bg : theme.ink }}>{word(category.name)}</T>
              </Pressable>
            );
          })}
        </ScrollView> : <View style={{ height: space[3] }} />}
        <Ornament width={width} />
      </View>

      <SectionList
        ref={list}
        sections={sections}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <DishCard product={item} />}
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, { backgroundColor: theme.bg }]}>
            {/* Site .category-heading: 30 px category icon in ink, 12 px gap, 23 px title on phones. */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              {section.category.icon_svg ? <Image source={menuAsset(section.category.icon_svg)} style={{ width: 30, height: 30 }} tintColor={theme.ink} /> : null}
              <T weight="bold" size={23} style={{ lineHeight: 30, flexShrink: 1 }}>{section.category.id === "results" ? section.category.name : word(section.category.name)}</T>
            </View>
          </View>
        )}
        stickySectionHeadersEnabled={false}
        onViewableItemsChanged={onViewable}
        onScroll={onScroll}
        scrollEventThrottle={16}
        viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120 + insets.bottom + measured }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        onScrollToIndexFailed={info => {
          // The target section is not rendered yet: jump close to it, then retry once it has rendered.
          list.current?.getScrollResponder()?.scrollTo({ y: info.averageItemLength * info.index, animated: false });
          const target = pending.current;
          setTimeout(() => { if (target !== null) list.current?.scrollToLocation({ sectionIndex: target, itemIndex: 0, viewOffset: 0, animated: true }); }, 120);
        }}
        ListHeaderComponent={state.stale ? (
          <Pressable onPress={reload} style={[styles.notice, { backgroundColor: theme.brandSoft }]}>
            <T size={14} style={{ color: theme.brandSoftInk }}>{t("Показано сохранённое меню. Нажмите, чтобы обновить.", "Showing the saved menu. Tap to refresh.")}</T>
          </Pressable>
        ) : undefined}
        ListEmptyComponent={
          <View style={{ padding: space[6], alignItems: "center", gap: space[3] }}>
            <T weight="semibold" size={18}>{t("Ничего не нашлось", "Nothing found")}</T>
            <T muted style={{ textAlign: "center" }}>
              {filters.selected.size ? t("Попробуйте другой запрос или уберите часть фильтров.", "Try another search or remove some filters.") : t("Попробуйте другое название или ингредиент.", "Try another name or ingredient.")}
            </T>
            {filters.selected.size ? <Button label={t("Сбросить фильтры", "Reset filters")} variant="outline" onPress={filters.reset} /> : null}
          </View>
        }
      />
      </Animated.View>
      </View>
      <View style={[styles.statusBar, { height: insets.top, backgroundColor: theme.bg }]} />
      <CartBar />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  statusBar: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 3 },
  topRow: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: space[4], paddingTop: space[2], gap: space[3] },
  languages: { flexDirection: "row", borderRadius: radius.pill, padding: 2 },
  language: { minWidth: 34, height: 28, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", paddingHorizontal: 6, borderWidth: 1, borderColor: "transparent" },
  iconButton: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  swatch: { width: 32, height: 32, borderRadius: 16, overflow: "hidden", flexDirection: "row", borderWidth: 2, transform: [{ rotate: "45deg" }] },
  swatchHalf: { flex: 1 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: space[2], marginHorizontal: space[4], marginTop: space[3] },
  filterButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  filterCount: { position: "absolute", top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: space[2], borderRadius: radius.pill, paddingHorizontal: space[4], height: 44 },
  searchInput: { flex: 1, fontSize: 16, height: 44 },
  chips: { gap: space[2], paddingHorizontal: space[4], paddingVertical: space[3] },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 38, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1 },
  sectionHeader: { paddingHorizontal: 0, paddingTop: space[5], paddingBottom: space[1] },
  notice: { margin: space[3], padding: space[3], borderRadius: radius.md },
});

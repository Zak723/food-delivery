import { Icon } from "@/components/icon";
import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import {
  allergenLabel,
  moneyLabel,
  portionLabel,
  reviewLabel,
} from "@/lib/menu";
import { useLanguage } from "@/hooks/use-language";
import { t } from "@/lib/language";
import { dishDescription, dishName, word } from "@/lib/i18n";
import { useBasket } from "@/state/basket";
import type { Menu, Product } from "@/lib/types";
import { DishPhoto } from "./dish-photo";
import { normalize, searchEntry, searchRanked } from "@/lib/search";
import { dietIndex, fittingVariants, type DietId } from "@/lib/diet";
import { DietFilter } from "./diet-filter";

const both = (ru: string, shown: string) => (ru === shown ? ru : `${shown} ${ru}`);
const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const ProductCard = memo(function ProductCard({
  product,
  hidden,
  quantities,
  fitting,
  onOpen,
  onAdd,
}: {
  product: Product;
  hidden: boolean;
  quantities: Map<string, number>;
  /** Variants that fit the active diet filters; undefined when no filter is on. */
  fitting?: string[];
  onOpen: (product: Product, card: HTMLElement, variantId?: string) => void;
  onAdd: (product: Product) => void;
}) {
  useLanguage();
  const name = dishName(product.id, product.name);
  const minimumPrice = Math.min(...product.variants.map(variant => variant.price_minor));
  const firstPrice = product.variants[0].price_minor;
  const pricesDiffer = product.variants.some(variant => variant.price_minor !== firstPrice);
  const quantity = product.variants.reduce((total, variant) => total + (quantities.get(variant.id) || 0), 0);
  const selectedVariantId = product.variants.find(variant => (quantities.get(variant.id) || 0) > 0)?.id;
  const variantCount = product.variants.length;
  const ingredients = product.ingredient_estimate?.items.map(word).join(", ");
  // Up to three variant names joined by a middle dot; the rest collapse into "ещё N".
  const shownVariants = fitting && fitting.length < variantCount
    ? product.variants.filter(variant => fitting.includes(variant.id))
    : product.variants;
  const variantNames = shownVariants.map(variant => word(variant.name));
  const preferredVariant = shownVariants === product.variants ? undefined : shownVariants[0]?.id;
  const summary = variantCount > 1
    ? [...variantNames.slice(0, 3), ...(variantNames.length > 3 ? [t(`ещё ${variantNames.length - 3}`, `${variantNames.length - 3} more`)] : [])].join(" · ")
    : ingredients
      ? ingredients[0].toLocaleUpperCase("ru") + ingredients.slice(1)
      : t("Состав уточняется", "Ingredients to be confirmed");
  const single = variantCount === 1;
  return (
    <Card asChild className="product-card gap-4">
      <article
        hidden={hidden}
        data-product-id={product.id}
        data-cats={product.category_ids.join(" ")}
      >
        <button
          type="button"
          className="product-open"
          aria-haspopup="dialog"
          aria-label={t("Открыть блюдо: ", "Open dish: ") + name}
          onClick={(event) => onOpen(product, event.currentTarget, preferredVariant)}
        />
        <DishPhoto product={product} context="catalog" />
        <CardHeader className="catalog-card-heading">
          <h2>{name}</h2>
          <p className="catalog-card-summary" title={variantCount > 1 ? variantNames.join(" · ") : `${t("Типовой состав", "Typical ingredients")}: ${summary}`}>
            {summary}
          </p>
          <div className="catalog-card-price">
            <b>{pricesDiffer ? t("от ", "from ") : ""}{moneyLabel(pricesDiffer ? minimumPrice : firstPrice)}</b>
            <Badge className="cart-badge" data-variant-id={selectedVariantId}
              hidden={!quantity} aria-label={t("В корзине: ", "In basket: ") + quantity}>
              {quantity || ""}
            </Badge>
            <button
              type="button"
              className="product-add"
              aria-label={(single ? t("Добавить в корзину: ", "Add to basket: ") : t("Выбрать вариант: ", "Choose an option: ")) + name}
              title={single ? t("Добавить в корзину", "Add to basket") : t("Выбрать вариант", "Choose an option")}
              aria-haspopup={single ? undefined : "dialog"}
              onClick={(event) => {
                if (single) onAdd(product);
                else onOpen(product, event.currentTarget, preferredVariant);
              }}
            >
              <Plus size={20} strokeWidth={2.25} aria-hidden="true" />
            </button>
          </div>
        </CardHeader>
      </article>
    </Card>
  );
});

export function Catalog({
  menu,
  loading,
  error,
  active,
  onOpen,
}: {
  menu: Menu | null;
  loading: boolean;
  error: string;
  active: boolean;
  onOpen: (product: Product, card: HTMLElement, variantId?: string) => void;
}) {
  const language = useLanguage();
  const [query, setQuery] = useState("");
  const [selectedDiets, setSelectedDiets] = useState<ReadonlySet<DietId>>(() => new Set());
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [arrows, setArrows] = useState({ previous: false, next: false });
  const controls = useRef<HTMLDivElement>(null),
    strip = useRef<HTMLDivElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    dragging: boolean;
  } | null>(null);
  const suppressClick = useRef(0);
  const basket = useBasket();
  const addToBasket = useRef(basket.add);
  addToBasket.current = basket.add;
  const addOne = useCallback(
    (product: Product) => addToBasket.current(product, product.variants[0], 1, ""),
    [],
  );
  const search = normalize(query.trim());
  const index = useMemo(
    () =>
      new Map(
        menu?.products.map((product) => [
          product.id,
          searchEntry([
            // Russian names stay searchable on the English site.
            both(product.name, dishName(product.id, product.name)),
            product.variants.map((v) => both(v.name, word(v.name))).join(" "),
            [
              ...product.variants.map(
                (v) =>
                  `${word(v.name)} ${portionLabel(v.portion)} ${allergenLabel(v, menu)}`,
              ),
              ...product.review_flags.map((flag) => reviewLabel(flag)),
              ...(product.ingredient_estimate?.items || []).map((item) => both(item, word(item))),
              ...product.category_ids.map(
                (id) => word(menu.categories.find((c) => c.id === id)?.name || ""),
              ),
            ].join(" "),
            dishDescription(product),
          ]),
        ]),
      ),
    [menu, language],
  );
  const rankedProducts = useMemo(
    () =>
      search
        ? searchRanked(search, menu?.products || [], (product) => index.get(product.id)!)
        : menu?.products || [],
    [menu, index, search],
  );
  const diets = useMemo(() => dietIndex(menu), [menu]);
  const fitting = useMemo(() => {
    if (!selectedDiets.size) return null;
    const result = new Map<string, string[]>();
    for (const product of menu?.products || []) {
      const ids = fittingVariants(diets, product, selectedDiets);
      if (ids.length) result.set(product.id, ids);
    }
    return result;
  }, [menu, diets, selectedDiets]);
  const filteredProducts = useMemo(
    () => (fitting ? rankedProducts.filter((p) => fitting.has(p.id)) : rankedProducts),
    [rankedProducts, fitting],
  );
  const matches = useMemo(() => new Set(filteredProducts.map(p => p.id)), [filteredProducts]);
  const filtering = !!search || !!fitting;
  const toggleDiet = useCallback((id: DietId) => {
    setSelectedDiets((old) => {
      const next = new Set(old);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);
  const resetDiets = useCallback(() => setSelectedDiets(new Set()), []);
  const visibleCategories = useMemo(
    () =>
      menu?.categories.filter((c) =>
        menu.products.some(
          (p) => p.category_ids.includes(c.id) && matches.has(p.id),
        ),
      ) || [],
    [menu, matches],
  );
  const categoryKey = visibleCategories.map((c) => c.id).join(" ");

  const updateArrows = useCallback(() => {
    const node = strip.current;
    if (!node) return;
    const first = node.querySelector<HTMLElement>(
      ".category-tab:not([hidden])",
    );
    const previous =
      !!first &&
      first.getBoundingClientRect().right <= node.getBoundingClientRect().left;
    const next = node.scrollLeft + node.clientWidth < node.scrollWidth - 2;
    setArrows((old) =>
      old.previous === previous && old.next === next ? old : { previous, next },
    );
  }, []);
  const reveal = useCallback(
    (tab: HTMLElement) => {
      const node = strip.current!;
      const a = tab.getBoundingClientRect(),
        r = node.getBoundingClientRect();
      // The arrows float over the strip's edges: keep the tab clear of them.
      const nav = node.parentElement!;
      const arrowWidth = (selector: string) =>
        nav.querySelector<HTMLElement>(selector)?.offsetWidth || 0;
      const left = r.left + 8 + (node.scrollLeft > 0 ? arrowWidth(".category-prev") : 0);
      const right =
        r.right - 8 -
        (node.scrollLeft + node.clientWidth < node.scrollWidth - 2 ? arrowWidth(".category-next") : 0);
      if (a.left < left)
        node.scrollBy({ left: a.left - left, behavior: "instant" });
      else if (a.right > right)
        node.scrollBy({ left: a.right - right, behavior: "instant" });
      updateArrows();
    },
    [updateArrows],
  );
  useLayoutEffect(() => {
    if (!active || !menu || !controls.current) return;
    let frame = 0;
    const root = controls.current.parentElement!;
    function sync() {
      frame = 0;
      if (document.documentElement.classList.contains("sheet-open")) return;
      const visible = [
        ...root.querySelectorAll<HTMLElement>(
          ".category-section:not([hidden])",
        ),
      ];
      if (!visible.length) {
        setActiveCategory(null);
        return;
      }
      const edge =
        Math.max(
          0,
          controls.current!.querySelector("nav")!.getBoundingClientRect()
            .bottom,
        ) + 24;
      let current = visible[0];
      for (const section of visible) {
        if (section.getBoundingClientRect().top <= edge) current = section;
        else break;
      }
      const last = visible[visible.length - 1];
      if (
        innerHeight + scrollY >= document.documentElement.scrollHeight - 3 &&
        last.getBoundingClientRect().top < innerHeight
      )
        current = last;
      setActiveCategory(current.dataset.category!);
    }
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    const measure = () => {
      if (!controls.current?.offsetHeight) return;
      document.documentElement.style.setProperty(
        "--catalog-controls-height",
        controls.current.offsetHeight + "px",
      );
      updateArrows();
      queue();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(controls.current);
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", measure);
    };
  }, [active, menu, categoryKey, search, selectedDiets, updateArrows]);
  useLayoutEffect(() => {
    const tab = strip.current?.querySelector<HTMLElement>(
      `.category-tab[data-category="${activeCategory}"]`,
    );
    if (tab && !tab.hidden) reveal(tab);
    else updateArrows();
  }, [activeCategory, categoryKey, language, reveal, updateArrows]);

  function scrollCategory(id: string) {
    const section = document.getElementById("category-" + id)!;
    const style = getComputedStyle(document.documentElement);
    const height =
      parseFloat(style.getPropertyValue("--site-header-height")) || 0;
    const currentOffset =
      parseFloat(style.getPropertyValue("--site-header-offset")) || 0;
    const baseTop =
      section.getBoundingClientRect().top +
      scrollY -
      controls.current!.offsetHeight -
      16;
    const headerOffset =
      baseTop < scrollY - 8
        ? height
        : baseTop > scrollY + 8
          ? 0
          : currentOffset;
    window.scrollTo({
      top: Math.max(0, baseTop - headerOffset),
      behavior: reducedMotion() ? "instant" : "smooth",
    });
  }
  function endDrag(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current || event.pointerId !== drag.current.id) return;
    if (drag.current.dragging) suppressClick.current = performance.now() + 350;
    drag.current = null;
    event.currentTarget.classList.remove("is-dragging");
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
  }
  return (
    <section
      id="catalog-page"
      className="site-page"
      data-page="catalog"
      hidden={!active}
      aria-label={t("Меню", "Menu")}
    >
      <div className="catalog-controls" ref={controls}>
        <div className="bar">
          <div className="catalog-search">
            <Icon
              className="catalog-search-icon"
              src="icons/search.svg"
            />
            <Input
              ref={searchInput}
              id="q"
              type="search"
              aria-label={t("Поиск блюда", "Search dishes")}
              placeholder={t("Найти самое вкусное", "Find something tasty")}
              disabled={loading || !menu}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Button type="button" variant="ghost" className="search-clear" aria-label={t("Очистить поиск", "Clear search")} hidden={!query}
              onMouseDown={event => event.preventDefault()}
              onClick={() => { setQuery(""); searchInput.current?.focus(); }}>
              <Icon src="icons/close.svg" />
            </Button>
          </div>
          <DietFilter selected={selectedDiets} disabled={loading || !menu} resultCount={matches.size} onToggle={toggleDiet} onReset={resetDiets} />
        </div>
        <nav
          className="category-nav"
          aria-label={t("Категории блюд", "Dish categories")}
          hidden={!!search || !visibleCategories.length}
        >
          <Button
            type="button"
            variant="secondary"
            className="category-arrow category-prev"
            aria-label={t("Прокрутить категории влево", "Scroll categories left")}
            disabled={!arrows.previous}
            onClick={() =>
              strip.current!.scrollBy({
                left: -strip.current!.clientWidth * 0.7,
                behavior: reducedMotion() ? "instant" : "smooth",
              })
            }
          >
            <ChevronLeft />
          </Button>
          <div
            className="category-tabs"
            ref={strip}
            onScroll={updateArrows}
            onPointerDown={(event) => {
              if (event.pointerType === "mouse" && event.button === 0) {
                suppressClick.current = 0;
                drag.current = {
                  id: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                  left: event.currentTarget.scrollLeft,
                  dragging: false,
                };
              }
            }}
            onPointerMove={(event) => {
              const state = drag.current;
              if (!state || state.id !== event.pointerId) return;
              const dx = event.clientX - state.x,
                dy = event.clientY - state.y;
              if (!state.dragging) {
                if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
                state.dragging = true;
                event.currentTarget.setPointerCapture(event.pointerId);
                event.currentTarget.classList.add("is-dragging");
              }
              event.preventDefault();
              event.currentTarget.scrollLeft = state.left - dx;
            }}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onClickCapture={(event) => {
              if (
                event.detail > 0 &&
                performance.now() < suppressClick.current
              ) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
          >
            {menu?.categories.map((category) => (
              <a
                className="category-tab"
                key={category.id}
                data-category={category.id}
                href={"#category-" + category.id}
                hidden={!visibleCategories.includes(category)}
                aria-current={
                  activeCategory === category.id ? "location" : undefined
                }
                draggable={false}
                onClick={(event) => {
                  event.preventDefault();
                  scrollCategory(category.id);
                }}
                onKeyDown={(event) => {
                  const tabs = [
                    ...strip.current!.querySelectorAll<HTMLAnchorElement>(
                      ".category-tab:not([hidden])",
                    ),
                  ];
                  let i = tabs.indexOf(event.currentTarget);
                  if (event.key === "ArrowRight") i = (i + 1) % tabs.length;
                  else if (event.key === "ArrowLeft")
                    i = (i - 1 + tabs.length) % tabs.length;
                  else if (event.key === "Home") i = 0;
                  else if (event.key === "End") i = tabs.length - 1;
                  else return;
                  event.preventDefault();
                  tabs[i].focus({ preventScroll: true });
                  reveal(tabs[i]);
                }}
              >
                {word(category.name)}
              </a>
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            className="category-arrow category-next"
            aria-label={t("Прокрутить категории вправо", "Scroll categories right")}
            disabled={!arrows.next}
            onClick={() =>
              strip.current!.scrollBy({
                left: strip.current!.clientWidth * 0.7,
                behavior: reducedMotion() ? "instant" : "smooth",
              })
            }
          >
            <ChevronRight />
          </Button>
        </nav>
      </div>
      <div id="count" role="status" aria-live="polite" hidden={!filtering}>
        {filtering && `${t("Найдено", "Found")}: ${matches.size} / ${menu?.products.length || 0}`}
      </div>
      <p id="catalog-error" role="alert" hidden={!error}>
        {error}
      </p>
      <div id="catalog" aria-busy={loading}>
        {search ? <section id="search-results" className="category-section" data-category="search" aria-labelledby="search-title" hidden={!matches.size}>
          <h2 id="search-title" className="category-heading">{t("Результаты поиска", "Search results")}</h2>
          <div className="grid">
            {filteredProducts.map(product => <ProductCard key={product.id} product={product} hidden={false} quantities={basket.quantities} fitting={fitting?.get(product.id)} onOpen={onOpen} onAdd={addOne} />)}
          </div>
        </section> : menu?.categories.map((category) => (
          <section
            id={"category-" + category.id}
            data-category={category.id}
            className="category-section"
            key={category.id}
            hidden={!visibleCategories.includes(category)}
            aria-labelledby={"category-title-" + category.id}
          >
            <h2
              className="category-heading"
              id={"category-title-" + category.id}
            >
              <Icon className="category-icon" src={category.icon_svg} size={30} />
              <span>{word(category.name)}</span>
            </h2>
            <div className="grid">
              {menu.products
                .filter((p) => p.category_ids.includes(category.id))
                .map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    hidden={!matches.has(product.id)}
                    quantities={basket.quantities}
                    fitting={fitting?.get(product.id)}
                    onOpen={onOpen}
                    onAdd={addOne}
                  />
                ))}
            </div>
          </section>
        ))}
      </div>
      <div id="empty" className="catalog-empty" hidden={!menu || matches.size > 0}>
        <p className="catalog-empty-title">{t("Ничего не нашлось", "Nothing found")}</p>
        <p className="catalog-empty-text">
          {search && fitting
            ? t("Попробуйте другой запрос или уберите часть фильтров.", "Try another search or remove some filters.")
            : fitting
              ? t("Таких блюд с этим сочетанием фильтров нет. Уберите один из них.", "No dishes match this combination of filters. Remove one of them.")
              : t("Попробуйте другое название или ингредиент.", "Try another name or ingredient.")}
        </p>
        <div className="catalog-empty-actions">
          {fitting && <Button type="button" variant="outline" onClick={resetDiets}>{t("Сбросить фильтры", "Reset filters")}</Button>}
          {search && <Button type="button" variant="outline" onClick={() => { setQuery(""); searchInput.current?.focus(); }}>{t("Очистить поиск", "Clear search")}</Button>}
        </div>
      </div>
    </section>
  );
}

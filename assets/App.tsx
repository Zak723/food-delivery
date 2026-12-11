import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Catalog } from "@/components/catalog";
import { DishDetails } from "@/components/dish-details";
import { ClearedToast, Order, OrderButton } from "@/components/order";
import { OrderConfirmation } from "@/components/order-confirmation";
import type { OrderReceipt } from "@/lib/order-receipt";
import { InformationPages } from "@/components/information-pages";
import { useHeader } from "@/hooks/use-header";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { BasketProvider, useBasket } from "@/state/basket";
import { menuPath } from "@/lib/menu";
import type { Menu, Product, Route } from "@/lib/types";
import information from "@/content/information.json";

const siteTitle = "Славянская кухня от Инны Высочин";
const routeLabels = {
  catalog: "Меню",
  delivery: information.delivery.title,
  faq: information.questions.title,
};
function readRoute(): Route {
  const hash = location.hash.slice(1);
  return Object.hasOwn(routeLabels, hash) ? (hash as Route) : "catalog";
}
function Shop() {
  const [route, setRoute] = useState(readRoute);
  const [menu, setMenu] = useState<Menu | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const [dish, setDish] = useState<{
    product: Product;
    card: HTMLElement;
    variantId?: string;
  } | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const header = useRef<HTMLElement>(null);
  const currentRoute = useRef(route),
    scrollPositions = useRef(new Map<Route, number>());
  const focusHeading = useRef(false);
  const { restore: restoreBasket } = useBasket();
  // Bring back the saved basket once the current menu is known (drops dishes no longer sold).
  useEffect(() => { if (menu) restoreBasket(menu); }, [menu, restoreBasket]);
  useLayoutEffect(() => {
    document.documentElement.classList.toggle(
      "sheet-open",
      !!dish || orderOpen || !!receipt,
    );
    return () => document.documentElement.classList.remove("sheet-open");
  }, [dish, orderOpen, receipt]);
  useLayoutEffect(() => {
    document.documentElement.dataset.page = route;
    document.title =
      route === "catalog" ? siteTitle : routeLabels[route] + " — " + siteTitle;
    window.scrollTo({
      top: scrollPositions.current.get(route) || 0,
      behavior: "instant",
    });
    if (focusHeading.current)
      document
        .querySelector<HTMLElement>(
          route === "catalog" ? ".catalog-intro h1" : `#${route}-page h1`,
        )
        ?.focus({ preventScroll: true });
  }, [route]);
  useHeader(header, route);
  useEffect(() => {
    function navigate() {
      scrollPositions.current.set(currentRoute.current, scrollY);
      const next = readRoute();
      currentRoute.current = next;
      focusHeading.current = true;
      setRoute(next);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(menuPath, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error("Menu request failed: " + response.status);
        const data: Menu = await response.json();
        if (
          !Array.isArray(data.products) ||
          !Array.isArray(data.categories) ||
          !data.service?.delivery_zones ||
          !data.allergen_taxonomy
        )
          throw new Error("Invalid menu data");
        setMenu(data);
        setError("");
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Не удалось открыть меню:", error);
        setError(
          "Не удалось загрузить меню. Обновите страницу или попробуйте позже.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, []);
  const openDish = useCallback(
    (product: Product, card: HTMLElement, variantId?: string) =>
      setDish({ product, card, variantId }),
    [],
  );
  return (
    <>
      <header className="site-header" ref={header}>
        <div className="site-header-inner">
          <nav className="site-nav" aria-label="Основная навигация">
            {(["catalog", "delivery", "faq"] as const).map((name) => (
              <Button asChild variant="ghost" key={name}>
                <a
                  href={"#" + name}
                  aria-current={route === name ? "page" : undefined}
                >
                  {routeLabels[name]}
                </a>
              </Button>
            ))}
          </nav>
          <ThemeSwitcher />
        </div>
      </header>
      <div
        className="catalog-intro"
        id="catalog-intro"
        hidden={route !== "catalog"}
      >
        <div className="catalog-hero">
          <div className="fd-ornament fd-ornament-sm" role="presentation" />
          <div className="catalog-hero-text">
            <h1 tabIndex={-1}>Славянская кухня</h1>
            <p className="catalog-hero-byline">от Инны Высочин</p>
          </div>
          <div className="fd-ornament fd-ornament-sm" role="presentation" />
        </div>
      </div>
      <main id="main-content">
        <Catalog
          menu={menu}
          loading={loading}
          error={error}
          active={route === "catalog"}
          onOpen={openDish}
        />
        <InformationPages route={route} />
      </main>
      <OrderButton onClick={() => setOrderOpen(true)} />
      <ClearedToast onUndo={() => setOrderOpen(true)} />
      {menu && dish && (
        <DishDetails
          key={dish.product.id}
          product={dish.product}
          initialVariantId={dish.variantId}
          menu={menu}
          openingCard={dish.card}
          onClose={() => setDish(null)}
        />
      )}
      {menu && (
        <Order
          open={orderOpen}
          onOpenChange={setOrderOpen}
          zones={menu.service.delivery_zones}
          products={menu.products}
          confirmationOpen={!!receipt}
          onSubmitted={sent => { setOrderOpen(false); setReceipt(sent); }}
        />
      )}
      {receipt && <OrderConfirmation receipt={receipt} onClose={() => setReceipt(null)} />}
    </>
  );
}
export default function App() {
  return (
    <BasketProvider>
      <Shop />
    </BasketProvider>
  );
}

import type { Product } from "@/lib/types";
import { iconPath } from "@/lib/menu";
import { t } from "@/lib/language";
import { dishName } from "@/lib/i18n";
import { Icon } from "./icon";

export function DishPhoto({ product, context }: {
  product?: Product;
  context: "catalog" | "details" | "basket";
}) {
  if (!product) return null;
  // No own illustration yet: category icon with the theme ornament along the edges
  // (design-system placeholder), not a stock photo. The small cart thumbnail shows the icon only.
  if (!product.image_url) {
    const category = product.category_ids[0];
    return (
      <figure className={`dish-photo dish-photo--${context} dish-photo--placeholder`} aria-hidden="true">
        {context !== "basket" && <span className="fd-ornament fd-ornament-sm dish-placeholder-edge" />}
        {category && <Icon className="dish-placeholder-icon" src={`icons/${category}.svg`} />}
        {context !== "basket" && <span className="fd-ornament fd-ornament-sm dish-placeholder-edge" />}
      </figure>
    );
  }
  const small = product.image_small_url || product.image_url;
  return (
    <figure className={`dish-photo dish-photo--${context}`}>
      <img
        src={iconPath(context === "details" ? product.image_url : small)}
        alt={t(product.image_alt || `${product.name} — пример подачи`, `${dishName(product.id, product.name)} — illustration`)}
        width={context === "basket" ? 64 : 1200}
        height={context === "basket" ? 64 : 750}
        loading={context === "details" ? "eager" : "lazy"}
        decoding="async"
      />
    </figure>
  );
}

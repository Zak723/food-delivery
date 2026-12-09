import type { Product } from "@/lib/types";
import { iconPath } from "@/lib/menu";

export function DishPhoto({ product, context }: {
  product?: Product;
  context: "catalog" | "details" | "basket";
}) {
  if (!product?.image_url) return null;
  const small = product.image_small_url || product.image_url;
  return (
    <figure className={`dish-photo dish-photo--${context}`}>
      <img
        src={iconPath(context === "details" ? product.image_url : small)}
        alt={product.image_alt || `${product.name} — пример подачи`}
        width={context === "basket" ? 64 : 1200}
        height={context === "basket" ? 64 : 750}
        loading={context === "details" ? "eager" : "lazy"}
        decoding="async"
      />
      {context === "basket" && <figcaption>Пример подачи</figcaption>}
    </figure>
  );
}

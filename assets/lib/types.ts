export interface Portion {
  min: number;
  max: number;
  unit: "g" | "ml" | "piece" | "serving";
}
export interface Variant {
  id: string;
  name: string;
  price_minor: number;
  portion: Portion | null;
  allergen_estimate: { items: { allergen_id: string }[] };
}
export interface Product {
  id: string;
  name: string;
  description: string;
  category_ids: string[];
  review_flags: string[];
  variants: Variant[];
}
export interface Category {
  id: string;
  name: string;
  icon_svg: string;
}
export interface DeliveryZone {
  city: string;
  fee_minor: number;
}
export interface Menu {
  products: Product[];
  categories: Category[];
  allergen_taxonomy: { id: string; name: string }[];
  service: { delivery_zones: DeliveryZone[] };
}
export interface BasketItem {
  product_id: string;
  product_name: string;
  variant_id: string;
  variant_name: string;
  price_minor: number;
  portion: Portion | null;
  notes: string;
  quantity: number;
}
export type Route = "catalog" | "delivery" | "faq" | "login";

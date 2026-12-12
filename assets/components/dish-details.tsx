import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { ResponsiveSheet } from "./responsive-sheet";
import { DishPhoto } from "./dish-photo";
import {
  allergenLabel,
  moneyLabel,
  portionLabel,
  reviewLabels,
} from "@/lib/menu";
import type { Menu, Product } from "@/lib/types";
import { useBasket } from "@/state/basket";

export function DishDetails({
  product,
  initialVariantId,
  menu,
  onClose,
  openingCard,
}: {
  product: Product;
  initialVariantId?: string;
  menu: Menu;
  onClose: () => void;
  openingCard: HTMLElement | null;
}) {
  const basket = useBasket();
  const [variantId, setVariantId] = useState(
    () =>
      product.variants.find((variant) => variant.id === initialVariantId)?.id ||
      product.variants.find((variant) => (basket.quantities.get(variant.id) || 0) > 0)?.id ||
      product.variants[0].id,
  );
  const inBasket = basket.quantities.get(variantId) || 0;
  const [quantity, setQuantity] = useState(() => Math.max(1, inBasket));
  const [notes, setNotes] = useState("");
  const plus = useRef<HTMLButtonElement>(null);
  useEffect(() => { setQuantity(Math.max(1, inBasket)); }, [variantId, inBasket]);
  const variant = product.variants.find((v) => v.id === variantId)!;
  const total = moneyLabel(variant.price_minor * quantity);
  const chooseVariant = (value: string) => {
    setVariantId(value);
    setNotes("");
    setQuantity(Math.max(1, basket.quantities.get(value) || 0));
  };
  const portionClass = (item: Product["variants"][number]) =>
    !item.portion || item.portion.unit === "serving" ? "portion-missing" : "";
  const badge = (item: Product["variants"][number]) => {
    const count = basket.quantities.get(item.id) || 0;
    return (
      <Badge className="cart-badge" data-variant-id={item.id} hidden={!count} aria-label={"В корзине: " + count}>
        {count || ""}
      </Badge>
    );
  };
  const cardPicker = (
    <RadioGroupPrimitive.Root
      className="variant-cards"
      name="dish-variant"
      value={variantId}
      onValueChange={chooseVariant}
      aria-label="Выберите вариант"
    >
      {product.variants.map((item) => (
        <RadioGroupPrimitive.Item
          key={item.id}
          id={item.id}
          value={item.id}
          className="variant-card"
          data-variant-id={item.id}
          aria-label={`${item.name} — ${moneyLabel(item.price_minor)}`}
        >
          <span className="variant-card-name">
            {item.name}
            <small className={portionClass(item)}>{portionLabel(item.portion)}</small>
          </span>
          <span className="variant-price">
            <b>{moneyLabel(item.price_minor)}</b>
            {badge(item)}
          </span>
          <small className="allergen-text">{allergenLabel(item, menu)}</small>
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
  const rows = product.variants.map((item) => (
    <li className="variant-row" key={item.id} data-variant-id={item.id}>
      <span>
        {item.name}
        <small className={portionClass(item)}>{portionLabel(item.portion)}</small>
      </span>
      <div className="variant-price">
        <b>{moneyLabel(item.price_minor)}</b>
        {badge(item)}
      </div>
      <small className="allergen-text">{allergenLabel(item, menu)}</small>
    </li>
  ));
  return (
    <ResponsiveSheet
      id="dish-sheet"
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={product.name}
      beforeTitle={<DishPhoto product={product} context="details" />}
      swipeToClose
      returnFocus={openingCard}
      footer={
        <div className="sheet-footer">
          <div
            className="sheet-quantity"
            role="group"
            aria-label="Количество блюда"
          >
            <div className="quantity-expanded" id="quantity-expanded">
              <Button
                variant="ghost"
                className="quantity-minus"
                aria-label="Уменьшить количество"
                disabled={quantity === 1}
                onClick={() => {
                  setQuantity((q) => q - 1);
                  if (quantity === 2) plus.current?.focus();
                }}
              >
                −
              </Button>
              <output id="dish-quantity" aria-label="Количество">
                {quantity}
              </output>
              <Button
                variant="ghost"
                ref={plus}
                className="quantity-plus"
                aria-label="Увеличить количество"
                onClick={() => setQuantity((q) => q + 1)}
              >
                +
              </Button>
            </div>
            <span className="quantity-status" role="status" aria-live="polite">
              Количество: {quantity}
            </span>
          </div>
          <Button
            className="sheet-add"
            data-long-price={total.length > 7 || undefined}
            onClick={() => {
              basket.setVariantQuantity(product, variant, quantity, notes);
              onClose();
            }}
          >
            <span>{inBasket ? "Сохранить" : "В корзину"}</span>
            <span aria-hidden="true">·</span>
            <span id="sheet-price">
              {total}
            </span>
          </Button>
        </div>
      }
    >
      <p className="dish-description">{product.description}</p>
      {product.variants.length === 1 && <div className="dish-ingredients">
        <p><span className="dish-ingredients-label">Состав:</span> {product.ingredient_estimate?.items.length ? product.ingredient_estimate.items.join(", ") : "уточняется у кухни."}</p>
      </div>}
      {product.variants.length > 1 ? (
        <fieldset className="sheet-options">
          <legend>Выберите вариант</legend>
          {cardPicker}
        </fieldset>
      ) : (
        <ul>{rows}</ul>
      )}
      <div className="flags">
        {product.review_flags
          .filter((flag) => reviewLabels[flag])
          .map((flag) => (
            <span className="flag" key={flag}>
              {reviewLabels[flag]}
            </span>
          ))}
      </div>
      <div className="dish-notes">
        <Label htmlFor="dish-notes">Пожелания к блюду</Label>
        <Input
          type="text"
          id="dish-notes"
          name="dish-notes"
          enterKeyHint="next"
          maxLength={300}
          placeholder="Например, соус отдельно"
          value={notes}
          disabled={inBasket > 0 && quantity <= inBasket}
          aria-describedby={inBasket ? "dish-notes-hint" : undefined}
          onChange={(event) => setNotes(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
            event.preventDefault();
            plus.current?.focus();
          }}
        />
        {inBasket > 0 && <p id="dish-notes-hint" className="dish-notes-hint">
          {quantity > inBasket ? "Пожелания относятся только к добавляемым порциям." : "Для добавления порций с пожеланиями увеличьте количество. Пожелания к уже добавленным порциям можно изменить в заказе."}
        </p>}
      </div>
    </ResponsiveSheet>
  );
}

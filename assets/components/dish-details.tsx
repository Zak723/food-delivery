import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ResponsiveSheet } from "./responsive-sheet";
import {
  allergenLabel,
  iconPath,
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
  const rows = product.variants.map((item) => {
    const inBasket = basket.quantities.get(item.id) || 0;
    const price = (
      <div className="variant-price">
        <b>{moneyLabel(item.price_minor)}</b>
        <Badge className="cart-badge" data-variant-id={item.id} hidden={!inBasket} aria-label={"В корзине: " + inBasket}>
          {inBasket || ""}
        </Badge>
      </div>
    );
    return (
      <li className="variant-row" key={item.id} data-variant-id={item.id}>
        {product.variants.length > 1 ? (
          <label className="variant-choice" htmlFor={item.id}>
            <span>
              {item.name}
              <small
                className={
                  !item.portion || item.portion.unit === "serving"
                    ? "portion-missing"
                    : ""
                }
              >
                {portionLabel(item.portion)}
              </small>
            </span>
            {price}
            <RadioGroupItem
              id={item.id}
              value={item.id}
              aria-label={`${item.name} — ${moneyLabel(item.price_minor)}`}
            />
            <small className="allergen-text">{allergenLabel(item, menu)}</small>
          </label>
        ) : (
          <>
            <span>
              {item.name}
              <small
                className={
                  !item.portion || item.portion.unit === "serving"
                    ? "portion-missing"
                    : ""
                }
              >
                {portionLabel(item.portion)}
              </small>
            </span>
            {price}
            <small className="allergen-text">{allergenLabel(item, menu)}</small>
          </>
        )}
      </li>
    );
  });
  return (
    <ResponsiveSheet
      id="dish-sheet"
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={product.name}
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
            onClick={() => {
              basket.setVariantQuantity(product, variant, quantity, notes);
              onClose();
            }}
          >
            <span>{inBasket ? "Сохранить" : "Добавить"}</span>
            <span aria-hidden="true">·</span>
            <span id="sheet-price">
              {moneyLabel(variant.price_minor * quantity)}
            </span>
          </Button>
        </div>
      }
    >
      <div className="meta">
        {product.category_ids.map((id) => {
          const category = menu.categories.find((c) => c.id === id)!;
          return (
            <span className="category-label" key={id}>
              <img
                className="category-icon"
                src={iconPath(category.icon_svg)}
                alt=""
              />
              <span>{category.name}</span>
            </span>
          );
        })}
      </div>
      <p className="dish-description">{product.description}</p>
      {product.variants.length > 1 ? (
        <fieldset className="sheet-options">
          <legend>Выберите вариант</legend>
          <RadioGroup
            name="dish-variant"
            value={variantId}
            onValueChange={value => { setVariantId(value); setNotes(""); }}
            aria-label="Выберите вариант"
          >
            <ul>{rows}</ul>
          </RadioGroup>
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

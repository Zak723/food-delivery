import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  menu,
  onClose,
  openingCard,
}: {
  product: Product;
  menu: Menu;
  onClose: () => void;
  openingCard: HTMLElement | null;
}) {
  const [variantId, setVariantId] = useState(product.variants[0].id);
  const [quantity, setQuantity] = useState(1);
  const [expanded, setExpanded] = useState(false);
  const [notes, setNotes] = useState("");
  const plus = useRef<HTMLButtonElement>(null);
  const basket = useBasket();
  const variant = product.variants.find((v) => v.id === variantId)!;
  const rows = product.variants.map((item) => (
    <li className="variant-row" key={item.id}>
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
          <div className="variant-price">
            <b>{moneyLabel(item.price_minor)}</b>
          </div>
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
          <div className="variant-price">
            <b>{moneyLabel(item.price_minor)}</b>
          </div>
          <small className="allergen-text">{allergenLabel(item, menu)}</small>
        </>
      )}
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
      returnFocus={openingCard}
      footer={
        <div className="sheet-footer">
          <div
            className="sheet-quantity"
            role="group"
            aria-label="Количество блюда"
          >
            {!expanded ? (
              <Button
                variant="ghost"
                className="quantity-compact"
                aria-label="Изменить количество, сейчас 1"
                aria-expanded={false}
                onClick={() => {
                  setExpanded(true);
                  requestAnimationFrame(() => plus.current?.focus());
                }}
              >
                1×
              </Button>
            ) : (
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
            )}
            <span className="quantity-status" role="status" aria-live="polite">
              Количество: {quantity}
            </span>
          </div>
          <Button
            className="sheet-add"
            onClick={() => {
              basket.add(product, variant, quantity, notes);
              onClose();
            }}
          >
            <span>Добавить</span>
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
            onValueChange={setVariantId}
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
        <Textarea
          id="dish-notes"
          name="dish-notes"
          rows={3}
          placeholder="Например, соус отдельно"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>
    </ResponsiveSheet>
  );
}

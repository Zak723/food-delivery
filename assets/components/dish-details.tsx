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
  reviewLabel,
} from "@/lib/menu";
import { useLanguage } from "@/hooks/use-language";
import { t } from "@/lib/language";
import { dishDescription, dishName, word } from "@/lib/i18n";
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
  useLanguage();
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
      <Badge className="cart-badge" data-variant-id={item.id} hidden={!count} aria-label={t("В корзине: ", "In basket: ") + count}>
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
      aria-label={t("Выберите вариант", "Choose an option")}
    >
      {product.variants.map((item) => (
        <RadioGroupPrimitive.Item
          key={item.id}
          id={item.id}
          value={item.id}
          className="variant-card"
          data-variant-id={item.id}
          aria-label={`${word(item.name)} — ${moneyLabel(item.price_minor)}`}
        >
          <span className="variant-card-name">
            {word(item.name)}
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
        {word(item.name)}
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
      title={dishName(product.id, product.name)}
      beforeTitle={<DishPhoto product={product} context="details" />}
      swipeToClose
      returnFocus={openingCard}
      footer={
        <div className="sheet-footer">
          <div
            className="sheet-quantity"
            role="group"
            aria-label={t("Количество блюда", "Dish quantity")}
          >
            <div className="quantity-expanded" id="quantity-expanded">
              <Button
                variant="ghost"
                className="quantity-minus"
                aria-label={t("Уменьшить количество", "Decrease quantity")}
                disabled={quantity === 1}
                onClick={() => {
                  setQuantity((q) => q - 1);
                  if (quantity === 2) plus.current?.focus();
                }}
              >
                −
              </Button>
              <output id="dish-quantity" aria-label={t("Количество", "Quantity")}>
                {quantity}
              </output>
              <Button
                variant="ghost"
                ref={plus}
                className="quantity-plus"
                aria-label={t("Увеличить количество", "Increase quantity")}
                onClick={() => setQuantity((q) => q + 1)}
              >
                +
              </Button>
            </div>
            <span className="quantity-status" role="status" aria-live="polite">
              {t("Количество", "Quantity")}: {quantity}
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
            <span>{inBasket ? t("Сохранить", "Save") : t("В корзину", "Add to basket")}</span>
            <span aria-hidden="true">·</span>
            <span id="sheet-price">
              {total}
            </span>
          </Button>
        </div>
      }
    >
      <p className="dish-description">{dishDescription(product)}</p>
      {product.variants.length === 1 && <div className="dish-ingredients">
        <p><span className="dish-ingredients-label">{t("Состав:", "Ingredients:")}</span> {product.ingredient_estimate?.items.length ? product.ingredient_estimate.items.map(word).join(", ") : t("уточняется у кухни.", "to be confirmed with the kitchen.")}</p>
      </div>}
      {product.variants.length > 1 ? (
        <fieldset className="sheet-options">
          <legend>{t("Выберите вариант", "Choose an option")}</legend>
          {cardPicker}
        </fieldset>
      ) : (
        <ul>{rows}</ul>
      )}
      <div className="flags">
        {product.review_flags
          .filter(reviewLabel)
          .map((flag) => (
            <span className="flag" key={flag}>
              {reviewLabel(flag)}
            </span>
          ))}
      </div>
      <div className="dish-notes">
        <Label htmlFor="dish-notes">{t("Пожелания к блюду", "Dish requests")}</Label>
        <Input
          type="text"
          id="dish-notes"
          name="dish-notes"
          enterKeyHint="next"
          maxLength={300}
          placeholder={t("Например, соус отдельно", "For example, sauce on the side")}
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
          {quantity > inBasket ? t("Пожелания относятся только к добавляемым порциям.", "Requests apply only to the portions you are adding.") : t("Для добавления порций с пожеланиями увеличьте количество. Пожелания к уже добавленным порциям можно изменить в заказе.", "To add portions with requests, increase the quantity. Requests for portions already added can be changed in the order.")}
        </p>}
      </div>
    </ResponsiveSheet>
  );
}

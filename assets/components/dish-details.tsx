import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { ResponsiveSheet } from "./responsive-sheet";
import { DishPhoto } from "./dish-photo";
import { SavedDishNote } from "./saved-dish-note";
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

// Phones get a compact "Add a request" button instead of an always-open field,
// like the mobile app. Same breakpoint as the icon-only filter button.
const PHONE = "(max-width: 600px)";
function usePhone() {
  return useSyncExternalStore(
    (notify) => {
      const query = matchMedia(PHONE);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => matchMedia(PHONE).matches,
  );
}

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
  const phone = usePhone();
  const [notesOpen, setNotesOpen] = useState(false);
  const notesInput = useRef<HTMLInputElement>(null);
  const showNotesInput = !phone || notesOpen;
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const plus = useRef<HTMLButtonElement>(null);
  useEffect(() => { setQuantity(Math.max(1, inBasket)); }, [variantId, inBasket]);
  // A dish already in the basket can be taken down to 0 here, which removes it.
  const minQuantity = inBasket ? 0 : 1;
  const removing = inBasket > 0 && quantity === 0;
  // New requests apply only to portions being added on top of the basket.
  const notesLocked = inBasket > 0 && quantity <= inBasket;
  const savedNotes = basket.items.filter((item) => item.variant_id === variantId && item.notes);
  const variant = product.variants.find((v) => v.id === variantId)!;
  const total = moneyLabel(variant.price_minor * quantity);
  const chooseVariant = (value: string) => {
    setVariantId(value);
    setNotes("");
    setNotesOpen(false);
    setEditingNote(null);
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
      onEscapeKeyDown={(event) => {
        // Escape first cancels editing a saved request, then closes the sheet.
        if (!editingNote) return;
        event.preventDefault();
        setEditingNote(null);
      }}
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
                disabled={quantity <= minQuantity}
                onClick={() => {
                  setQuantity((q) => Math.max(minQuantity, q - 1));
                  if (quantity === minQuantity + 1) plus.current?.focus();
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
            data-long-price={(!removing && total.length > 7) || undefined}
            data-removing={removing || undefined}
            onClick={() => {
              basket.setVariantQuantity(product, variant, quantity, notesLocked ? "" : notes);
              onClose();
            }}
          >
            {removing ? <span>{t("Удалить из корзины", "Remove from basket")}</span> : <>
              <span>{inBasket ? t("Сохранить", "Save") : t("В корзину", "Add to basket")}</span>
              <span aria-hidden="true">·</span>
              <span id="sheet-price">
                {total}
              </span>
            </>}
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
      {savedNotes.length > 0 && <div className="saved-notes">
        {savedNotes.map((item) => {
          const key = basket.itemKey(item);
          return <SavedDishNote key={key} item={item}
            portions={item.quantity < inBasket ? item.quantity : undefined}
            editing={editingNote === key} disabled={!!editingNote && editingNote !== key}
            onEdit={() => setEditingNote(key)} onCancel={() => setEditingNote(null)}
            onSave={(value) => { basket.updateNotes(key, value); setEditingNote(null); }} />;
        })}
      </div>}
      <div className="dish-notes">
        {notesLocked ? <p className="dish-notes-hint">
          {t("Чтобы добавить порции с другим пожеланием, увеличьте количество.", "To add portions with another request, increase the quantity.")}
        </p> : <>
          {showNotesInput ? <>
            <Label htmlFor="dish-notes" className={phone ? "sr-only" : undefined}>{t("Пожелания к блюду", "Dish requests")}</Label>
            <Input
              ref={notesInput}
              type="text"
              id="dish-notes"
              name="dish-notes"
              enterKeyHint="next"
              maxLength={300}
              placeholder={t("Например, соус отдельно", "For example, sauce on the side")}
              value={notes}
              aria-describedby={inBasket ? "dish-notes-hint" : undefined}
              onChange={(event) => setNotes(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
                event.preventDefault();
                plus.current?.focus();
              }}
            />
          </> : (
            <Button
              type="button"
              variant="ghost"
              className="dish-notes-trigger"
              aria-expanded={false}
              aria-describedby={inBasket ? "dish-notes-hint" : undefined}
              onClick={() => {
                setNotesOpen(true);
                requestAnimationFrame(() => notesInput.current?.focus());
              }}
            >
              <Icon src="icons/message-square-plus.svg" size={18} />
              {t("Добавить пожелание к блюду", "Add a request for this dish")}
            </Button>
          )}
          {inBasket > 0 && <p id="dish-notes-hint" className="dish-notes-hint">
            {t("Пожелания относятся только к добавляемым порциям.", "Requests apply only to the portions you are adding.")}
          </p>}
        </>}
      </div>
    </ResponsiveSheet>
  );
}

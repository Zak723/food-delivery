import { Icon } from "@/components/icon";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ResponsiveSheet } from "./responsive-sheet";
import { CartItemNotes } from "./cart-item-notes";
import { useLanguage } from "@/hooks/use-language";
import { t } from "@/lib/language";
import { dishName, orderErrorLabel, timeNoteLabel, word } from "@/lib/i18n";
import { DishPhoto } from "./dish-photo";
import { useBasket } from "@/state/basket";
import {
  amountRange,
  basketMeasures,
  deliveryDays,
  moneyLabel,
  resolveZone,
} from "@/lib/menu";
import type { BasketItem, DeliveryZone, Product } from "@/lib/types";
import { parseCustomerContact } from "@/lib/contact";
import { deliveryTimeNote, hasAddressDetails } from "@/lib/delivery";
import type { CheckoutRequest, OrderReceipt } from "@/lib/order-receipt";
import { Turnstile, type TurnstileHandle } from "./turnstile";
import { Info } from "lucide-react";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";

const timeNote = deliveryTimeNote;

function MeasureInfo({ incomplete }: { incomplete: boolean }) {
  return <Popover>
    <PopoverTrigger asChild>
      <Button type="button" variant="ghost" size="icon" className="cart-measure-info" aria-label={t("Как рассчитаны вес и объём", "How weight and volume are calculated")}>
        <Info size={16} aria-hidden="true" />
      </Button>
    </PopoverTrigger>
    <PopoverContent className="cart-measure-popover" side="top" align="start" collisionPadding={16} aria-label={t("Расчёт веса и объёма", "Weight and volume calculation")}>
      <p>{incomplete
        ? t("Суммы рассчитаны по известной фасовке. У части блюд вес или объём не указан.", "Totals are based on the known pack sizes. Some dishes have no weight or volume specified.")
        : t("Вес и объём рассчитаны по указанной в меню фасовке.", "Weight and volume are based on the pack sizes given in the menu.")}</p>
    </PopoverContent>
  </Popover>;
}

export function OrderButton({ onClick }: { onClick: () => void }) {
  useLanguage();
  const { quantity, subtotal } = useBasket();
  const [counter, setCounter] = useState({
    value: quantity,
    previous: quantity,
  });
  if (counter.value !== quantity)
    setCounter({ value: quantity, previous: counter.value });
  useEffect(() => {
    document.documentElement.classList.toggle("has-order", quantity > 0);
    return () => document.documentElement.classList.remove("has-order");
  }, [quantity]);
  return (
    <Button
      className="order-button"
      hidden={!quantity}
      aria-haspopup="dialog"
      onClick={onClick}
      aria-label={t(`Посмотреть заказ. Количество: ${quantity}. Стоимость блюд: ${moneyLabel(subtotal)}`, `View order. Quantity: ${quantity}. Dishes total: ${moneyLabel(subtotal)}`)}
    >
      <span className="order-button-count" key={counter.value}>
        <span
          className="order-count-value"
          data-animate={counter.previous > 0 && counter.previous !== quantity}
        >
          {quantity}
        </span>
        {counter.previous > 0 && counter.previous !== quantity && (
          <span className="order-count-previous" aria-hidden="true">
            {counter.previous}
          </span>
        )}
      </span>
      <span className="order-button-label">
        <Icon className="order-button-icon" src="icons/shopping-basket.svg" />
        <span>{t("Посмотреть заказ", "View order")}</span>
      </span>
      <span className="order-button-price">{moneyLabel(subtotal)}</span>
    </Button>
  );
}

/** "Корзина очищена · Вернуть" at the bottom of the page for a few seconds after clearing. */
export function ClearedToast({ onUndo }: { onUndo: () => void }) {
  useLanguage();
  const { canUndoClear, undoClear } = useBasket();
  const action = useRef<HTMLButtonElement>(null);
  const undone = useRef(false);
  useEffect(() => {
    if (!canUndoClear) return;
    undone.current = false;
    action.current?.focus({ preventScroll: true });
    const button = action.current;
    return () => {
      // Keep keyboard users in place when the toast goes away.
      // By now the button is already out of the page, so focus has fallen back to the body.
      if (!undone.current && button && [button, document.body].includes(document.activeElement as HTMLElement))
        document.querySelector<HTMLElement>(".site-nav a[aria-current]")?.focus({ preventScroll: true });
    };
  }, [canUndoClear]);
  return (
    <div className="cart-undo-region" role="status" aria-live="polite">
      {canUndoClear && (
        <div className="cart-undo">
          <span>{t("Корзина очищена", "Basket cleared")}</span>
          <button type="button" ref={action} className="cart-undo-action"
            onClick={() => { undone.current = true; undoClear(); onUndo(); }}>{t("Вернуть", "Undo")}</button>
        </div>
      )}
    </div>
  );
}

export function Order({
  open,
  onOpenChange,
  zones,
  products,
  onSubmitted,
  confirmationOpen,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  zones: DeliveryZone[];
  products: Product[];
  onSubmitted: (receipt: OrderReceipt) => void;
  confirmationOpen: boolean;
}) {
  useLanguage();
  const basket = useBasket();
  const [step, setStep] = useState<"cart" | "checkout">("cart");
  const [editingNotes, setEditingNotes] = useState<string | null>(null);
  const hasNotesEditor = basket.items.some(item => basket.itemKey(item) === editingNotes);
  const [justCleared, setJustCleared] = useState(false);
  useEffect(() => { if (open) setJustCleared(false); }, [open]);
  function clearBasket() {
    setEditingNotes(null);
    // The empty basket closes; "Корзина очищена · Вернуть" appears at the bottom of the page.
    setJustCleared(true);
    basket.clear();
    onOpenChange(false);
  }
  const [customerName, setCustomerName] = useState("");
  const [contact, setContact] = useState("");
  const [address, setAddress] = useState(""),
    [wishes, setWishes] = useState("");
  const [payment, setPayment] = useState(""),
    [date, setDate] = useState(""),
    [message, setMessage] = useState("");
  const [days, setDays] = useState(deliveryDays);
  const [attempted, setAttempted] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(false);
  const sendingRef = useRef(false);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  const contactInput = useRef<HTMLInputElement>(null);
  const addressInput = useRef<HTMLInputElement>(null);
  const paymentSection = useRef<HTMLFieldSetElement>(null);
  const dateSection = useRef<HTMLFieldSetElement>(null);
  const cartItems = useRef<HTMLDivElement>(null);
  const security = useRef<TurnstileHandle>(null);
  useEffect(() => {
    setEditingNotes(null);
    if (!open) return;
    setStep("cart");
    setMessage("");
    setAttempted(false);
    const next = deliveryDays();
    setDays(next);
    setDate((current) =>
      next.some((day) => day.value === current) ? current : "",
    );
  }, [open]);
  const zone = resolveZone(address, zones);
  const total = zone ? basket.subtotal + zone.fee_minor : null;
  const checkout = step === "checkout";
  const customerContact = parseCustomerContact(contact);
  const contactError = !contact.trim()
    ? t("Укажите телефон или Telegram для связи.", "Enter a phone number or Telegram so we can contact you.")
    : !customerContact
      ? t("Введите номер телефона с кодом страны или имя Telegram, например username.", "Enter a phone number with the country code or a Telegram name, for example username.")
      : "";
  const addressError = !address.trim()
    ? t("Укажите адрес доставки.", "Enter the delivery address.")
    : !zone
      ? t("Укажите населённый пункт или ближайший город: Никосия, Ларнака, Лимассол или Пафос.", "Enter your town or village, or the nearest city: Nicosia, Larnaca, Limassol or Paphos.")
      : !hasAddressDetails(address)
        ? t("Добавьте улицу, дом и при необходимости квартиру.", "Add the street, building and, if needed, the flat.")
        : "";
  const paymentError = ["revolut", "cash"].includes(payment)
    ? ""
    : t("Выберите способ оплаты.", "Choose a payment method.");
  const dateError = days.some((day) => day.value === date)
    ? ""
    : t("Выберите день доставки.", "Choose a delivery day.");
  const { sums, incomplete } = basketMeasures(basket.items);
  const tariffs = new Map<number, string[]>();
  for (const zone of zones)
    tariffs.set(zone.fee_minor, [
      ...(tariffs.get(zone.fee_minor) || []),
      zone.city,
    ]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!basket.items.length || sendingRef.current) return;
    setAttempted(true);
    setMessage("");
    setSendError(false);
    if (contactError || addressError || dateError || paymentError || !zone || !customerContact) {
      requestAnimationFrame(() => {
        const section = contactError
            ? contactInput.current
            : addressError
              ? addressInput.current
              : dateError
                ? dateSection.current
                : paymentSection.current;
        const control =
          section instanceof HTMLInputElement
            ? section
            : section?.querySelector<HTMLButtonElement>('[role="radio"]');
        control?.focus({ preventScroll: true });
        section?.scrollIntoView({
          block: "center",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
      });
      return;
    }
    const token = security.current?.token();
    if (!token) {
      setSendError(true);
      setMessage(t("Пройдите проверку безопасности перед оформлением заказа.", "Complete the security check before placing the order."));
      security.current?.focus();
      return;
    }
    const request: CheckoutRequest = {
      customer: {
        name: customerName.trim(),
        contact: customerContact,
      },
      items: basket.items.map((item) => ({ ...item })),
      address: address.trim(),
      city: zone.city,
      delivery_date: date,
      delivery_time_note: timeNote,
      courier_instructions: "",
      payment,
      wishes: wishes.trim(),
      subtotal_minor: basket.subtotal,
      delivery_fee_minor: zone.fee_minor,
      total_minor: basket.subtotal + zone.fee_minor,
      currency: "EUR",
    };
    window.dispatchEvent(new CustomEvent("menu:checkout", { detail: request }));
    const signature = JSON.stringify(request);
    if (attempt.current?.signature !== signature)
      attempt.current = { signature, key: crypto.randomUUID() };
    sendingRef.current = true;
    setSending(true);
    setMessage(t("Отправляем тестовый заказ…", "Sending the test order…"));
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": attempt.current.key },
        body: JSON.stringify({ ...request, turnstile_token: token }),
        signal: AbortSignal.timeout(25_000),
      });
      if (!response.headers.get("Content-Type")?.includes("application/json"))
        throw new Error(t("Тестовая отправка пока не настроена.", "Test ordering is not set up yet."));
      const result = await response.json();
      if (!response.ok || result.status !== "sent" || result.test !== true || typeof result.id !== "string")
        throw new Error(orderErrorLabel(result));
      const receipt: OrderReceipt = {
        id: result.id, test: result.test,
        sentAt: typeof result.created_at === "number" ? new Date(result.created_at).toISOString() : new Date().toISOString(),
        order: structuredClone(result.order ?? request), duplicate: result.duplicate === true,
        trackingUrl: typeof result.tracking_url === "string" && /^https:\/\/t\.me\/TestZakharFoodBot\?start=order_[a-f0-9]{32}$/.test(result.tracking_url) ? result.tracking_url : undefined,
      };
      basket.completeOrder(request.items);
      setCustomerName("");
      setContact("");
      setAddress("");
      setWishes("");
      setPayment("");
      setDate("");
      setAttempted(false);
      setMessage("");
      setSendError(false);
      setStep("cart");
      attempt.current = null;
      onSubmitted(receipt);
      window.dispatchEvent(new CustomEvent("menu:order-sent", { detail: { id: result.id, test: true } }));
      return;
    } catch (error) {
      setSendError(true);
      setMessage(error instanceof Error && !["TimeoutError", "AbortError", "TypeError"].includes(error.name)
        ? error.message
        : t("Не удалось подтвердить отправку. Проверьте чат с ботом и повторите попытку с теми же данными.", "We could not confirm that the order was sent. Check the chat with the bot and try again with the same details."));
    } finally {
      security.current?.reset();
      sendingRef.current = false;
      setSending(false);
    }
    requestAnimationFrame(() =>
      document.querySelector(".checkout-message")?.scrollIntoView({
        block: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      }),
    );
  }
  function changeQuantity(key: string, delta: number) {
    basket.change(key, delta);
    requestAnimationFrame(() => {
      const row = [
        ...(cartItems.current?.querySelectorAll<HTMLElement>(".cart-item") ||
          []),
      ].find((row) => row.dataset.cartKey === key);
      const target =
        row?.querySelector<HTMLButtonElement>(
          `button[data-delta="${delta}"]`,
        ) ||
        cartItems.current?.querySelector<HTMLButtonElement>("button") ||
        document.querySelector<HTMLButtonElement>(".cart-return");
      target?.focus({ preventScroll: true });
    });
  }
  function saveNotes(item: BasketItem, notes: string) {
    const key = basket.itemKey({ ...item, notes: notes.trim() });
    basket.updateNotes(basket.itemKey(item), notes);
    setEditingNotes(null);
    requestAnimationFrame(() => {
      [...(cartItems.current?.querySelectorAll<HTMLElement>(".cart-item") || [])]
        .find(row => row.dataset.cartKey === key)
        ?.querySelector<HTMLButtonElement>(".cart-notes-trigger")?.focus();
    });
  }
  return (
    <ResponsiveSheet
      id="order-sheet"
      open={open}
      onOpenChange={onOpenChange}
      title={checkout ? t("Оформление заказа", "Checkout") : t("Корзина", "Basket")}
      swipeToClose={!checkout}
      titleAfter={!checkout && basket.items.length > 0
        ? <Button type="button" variant="secondary" className="cart-clear" onClick={clearBasket}>
            <Icon src="icons/trash.svg" size={16} />
            {t("Очистить", "Clear")}
          </Button>
        : undefined}
      headerAction={
        <Button type="button" variant="ghost" className="order-close" aria-label={t("Закрыть корзину", "Close basket")}
          onClick={() => onOpenChange(false)}>
          <Icon src="icons/close.svg" size={24} />
        </Button>
      }
      returnFocus={document.querySelector(".order-button")}
      restoreFocus={!confirmationOpen && !justCleared}
      onEscapeKeyDown={event => {
        if (!hasNotesEditor) return;
        event.preventDefault();
        const key = editingNotes;
        setEditingNotes(null);
        requestAnimationFrame(() => {
          [...(cartItems.current?.querySelectorAll<HTMLElement>(".cart-item") || [])]
            .find(row => row.dataset.cartKey === key)
            ?.querySelector<HTMLButtonElement>(".cart-notes-trigger")?.focus();
        });
      }}
      back={
        checkout ? (
          <Button
            variant="secondary"
            className="cart-back"
            disabled={sending}
            onClick={() => setStep("cart")}
          >
            <Icon src="icons/arrow-left.svg" size={16} />
            {t("Назад", "Back")}
          </Button>
        ) : undefined
      }
      footer={
        checkout ? (
          <div className="sheet-footer checkout-footer" key="checkout-footer">
            <Button
              type="submit"
              form="checkout-form"
              className="sheet-add checkout-submit"
              disabled={sending}
            >
              <span>{sending ? t("Отправляем…", "Sending…") : t("Оформить заказ", "Place order")}</span>
              <span aria-hidden="true">·</span>
              <span className="checkout-total">
                {moneyLabel(total ?? basket.subtotal)}
              </span>
            </Button>
          </div>
        ) : (
          basket.items.length > 0 && (
            <div className="sheet-footer cart-footer" key="cart-footer">
              {hasNotesEditor && <p className="cart-notes-pending" role="status">{t("Сохраните или отмените изменения пожелания.", "Save or cancel the changes to your request.")}</p>}
              <Button
                type="button"
                className="sheet-add cart-continue"
                disabled={hasNotesEditor}
                onClick={(event) => {
                  event.preventDefault();
                  setStep("checkout");
                  setMessage("");
                  setAttempted(false);
                }}
              >
                <span>{t("Продолжить", "Continue")}</span>
                <span aria-hidden="true">·</span>
                <span className="cart-continue-price">
                  {moneyLabel(basket.subtotal)}
                </span>
              </Button>
            </div>
          )
        )
      }
    >
      <div className="cart-view" hidden={checkout}>
        <div className="order-items" ref={cartItems}>
          {basket.items.map((item) => (
            <div
              className="cart-item"
              data-cart-key={basket.itemKey(item)}
              data-single-variant={products.find(product => product.id === item.product_id)?.variants.length === 1 || undefined}
              key={basket.itemKey(item)}
            >
              <div className="cart-item-info">
                <DishPhoto product={products.find(product => product.id === item.product_id)} context="basket" />
                <div className="cart-item-description">
                <h3>{dishName(item.product_id, item.product_name)}</h3>
                {item.variant_name !== "Порция" && <p>{word(item.variant_name)}</p>}
                <small>
                  {moneyLabel(item.price_minor)} /{" "}
                  {item.portion
                    ? amountRange(
                        item.portion.min,
                        item.portion.max,
                        item.portion.unit,
                      )
                    : t("Фасовка не указана", "Pack size not specified")}
                </small>
                </div>
              </div>
              <div className="cart-item-right">
                <b
                  className="cart-line-price"
                  aria-label={
                    t("Стоимость позиции: ", "Row total: ") +
                    moneyLabel(item.price_minor * item.quantity)
                  }
                >
                  {moneyLabel(item.price_minor * item.quantity)}
                </b>
                <div
                  className="cart-stepper"
                  role="group"
                  aria-label={
                    t("Количество: ", "Quantity: ") +
                    dishName(item.product_id, item.product_name) +
                    (item.variant_name === "Порция"
                      ? ""
                      : " · " + word(item.variant_name))
                  }
                >
                  <Button
                    variant="ghost"
                    data-delta="-1"
                    aria-label={t("Уменьшить количество: ", "Decrease quantity: ") + dishName(item.product_id, item.product_name)}
                    onClick={() => changeQuantity(basket.itemKey(item), -1)}
                  >
                    −
                  </Button>
                  <output aria-label={t("Количество", "Quantity")}>{item.quantity}</output>
                  <Button
                    variant="ghost"
                    data-delta="1"
                    aria-label={t("Увеличить количество: ", "Increase quantity: ") + dishName(item.product_id, item.product_name)}
                    onClick={() => changeQuantity(basket.itemKey(item), 1)}
                  >
                    +
                  </Button>
                </div>
              </div>
              <CartItemNotes item={item} editing={editingNotes === basket.itemKey(item)}
                disabled={hasNotesEditor} onEdit={() => setEditingNotes(basket.itemKey(item))}
                onCancel={() => setEditingNotes(null)} onSave={notes => saveNotes(item, notes)} />
            </div>
          ))}
        </div>
        <div className="cart-empty" hidden={!!basket.items.length}>
          <h3>{t("Корзина пуста", "Your basket is empty")}</h3>
          <p>{t("Выберите что-нибудь вкусное из меню.", "Choose something tasty from the menu.")}</p>
          <Button className="cart-return" onClick={() => onOpenChange(false)}>
            {t("К меню", "To the menu")}
          </Button>
        </div>
        <div className="cart-summary" hidden={!basket.items.length}>
          <dl>
            {!!sums.g.max && <div>
              <dt className="cart-measure-label">{t("Суммарный вес", "Total weight")}<MeasureInfo incomplete={incomplete} /></dt>
              <dd className="cart-weight">
                {amountRange(sums.g.min, sums.g.max, "g")}
              </dd>
            </div>}
            {!!sums.ml.max && <div>
              <dt className="cart-measure-label">{t("Суммарный объём", "Total volume")}{!sums.g.max && <MeasureInfo incomplete={incomplete} />}</dt>
              <dd className="cart-volume">
                {amountRange(sums.ml.min, sums.ml.max, "ml")}
              </dd>
            </div>}
            <div className="cart-pieces-row" hidden={!sums.piece.max}>
              <dt>{t("Штучные блюда", "Items sold by the piece")}</dt>
              <dd className="cart-pieces">
                {amountRange(sums.piece.min, sums.piece.max, "piece")}
              </dd>
            </div>
            <div className="cart-cost">
              <dt>{t("Стоимость блюд", "Dishes total")}</dt>
              <dd className="cart-subtotal">{moneyLabel(basket.subtotal)}</dd>
            </div>
          </dl>
        </div>
      </div>
      <div className="checkout-view" hidden={!checkout}>
        <form
          className="checkout-form"
          id="checkout-form"
          noValidate
          inert={sending}
          aria-busy={sending}
          onSubmit={submit}
          onInput={() => setMessage("")}
        >
          {/*<h3 className="checkout-section-title">Ваши контакты</h3>*/}
          <Label htmlFor="customer-name">
            {t("Как к вам обращаться", "Your name")}
          </Label>
          <Input
            id="customer-name"
            name="customer-name"
            autoComplete="name"
            maxLength={80}
            placeholder={t("Ваше имя (необязательно)", "Name (optional)")}
            value={customerName}
            onChange={(event) => setCustomerName(event.target.value)}
          />
          <Label htmlFor="customer-contact">
            {t("Телефон или Telegram", "Phone or Telegram")}<span className="checkout-required" aria-hidden="true" />
          </Label>
          <Input
            ref={contactInput}
            id="customer-contact"
            name="customer-contact"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={100}
            placeholder={t("+357 … или username", "+357 … or username")}
            required
            aria-invalid={(attempted && !!contactError) || undefined}
            aria-describedby={
              attempted && contactError ? "contact-hint contact-error" : "contact-hint"
            }
            value={contact}
            onChange={(event) => setContact(event.target.value)}
            onBlur={(event) => {
              const parsed = parseCustomerContact(event.target.value);
              if (parsed?.type === "telegram") setContact(parsed.value);
            }}
          />
{/*          <p className="checkout-hint" id="contact-hint">
            Чтобы мы могли подтвердить заказ и связаться с вами перед доставкой
          </p>*/}
          {attempted && contactError && (
            <p className="checkout-error" id="contact-error" role="alert">
              {contactError}
            </p>
          )}
          <Label className="checkout-section-title" htmlFor="delivery-address">
            {t("Куда доставить", "Delivery address")}<span className="checkout-required" aria-hidden="true" />
          </Label>
          <Input
            ref={addressInput}
            id="delivery-address"
            name="address"
            autoComplete="street-address"
            placeholder={t("Город или деревня, улица, дом, квартира", "City or village, street, building, flat")}
            list="delivery-address-suggestions"
            aria-describedby={
              attempted && addressError
                ? "delivery-tariffs address-error"
                : "delivery-tariffs"
            }
            aria-invalid={(attempted && !!addressError) || undefined}
            required
            value={address}
            onChange={(event) => {
              setAddress(event.target.value);
            }}
          />
          {attempted && addressError && (
            <p className="checkout-error" id="address-error" role="alert">
              {addressError}
            </p>
          )}
          <datalist id="delivery-address-suggestions">
            {zones.map((zone) => (
              <option key={zone.city} value={word(zone.city) + ", "} />
            ))}
          </datalist>
          <div className="address-delivery">
            <span className="address-delivery-label">
              {zone ? t("Доставка · ", "Delivery · ") + word(zone.city) : t("Стоимость доставки", "Delivery cost")}
            </span>
            {zone ? (
              <strong className="address-delivery-price">
                {moneyLabel(zone.fee_minor)}
              </strong>
            ) : (
              <Badge variant="secondary" className="bg-secondary text-muted-foreground">
                {t("Укажите адрес", "Enter address")}
              </Badge>
            )}
          </div>
          <p className="delivery-tariffs" id="delivery-tariffs">
            {[...tariffs]
              .map(
                ([fee, cities]) => cities.map(word).join(", ") + " — " + moneyLabel(fee),
              )
              .join(" · ")}
          </p>
          <fieldset className="delivery-date" ref={dateSection}>
            <legend>{t("Когда доставить", "Delivery day")}<span className="checkout-required" aria-hidden="true" /></legend>
            <RadioGroup
              className="delivery-days"
              name="delivery-date"
              value={date}
              onValueChange={setDate}
              required
              aria-label={t("Когда доставить", "Delivery day")}
              aria-invalid={(attempted && !!dateError) || undefined}
              aria-describedby={
                attempted && dateError ? "date-error" : undefined
              }
            >
              {days.map((day) => (
                <label
                  className="delivery-day"
                  htmlFor={"day-" + day.value}
                  key={day.value}
                >
                  <RadioGroupItem
                    id={"day-" + day.value}
                    value={day.value}
                    aria-label={day.label}
                  />
                  <span className="delivery-day-weekday">{day.weekday}</span>
                  <span className="delivery-day-number">{day.number}</span>
                  <span className="delivery-day-month">{day.month}</span>
                </label>
              ))}
            </RadioGroup>
            {attempted && dateError && (
              <p className="checkout-error" id="date-error" role="alert">
                {dateError}
              </p>
            )}
          </fieldset>
          <p className="delivery-time-notice">{timeNoteLabel(timeNote)}</p>
          <fieldset className="payment-options" ref={paymentSection}>
            <legend>{t("Способ оплаты", "Payment method")}<span className="checkout-required" aria-hidden="true" /></legend>
            <RadioGroup
              name="payment"
              value={payment}
              onValueChange={setPayment}
              required
              aria-label={t("Способ оплаты", "Payment method")}
              aria-invalid={(attempted && !!paymentError) || undefined}
              aria-describedby={
                attempted && paymentError ? "payment-error" : undefined
              }
            >
              {[
                ["revolut", t("Револют", "Revolut")],
                ["cash", t("Наличные курьеру", "Cash to the courier")],
              ].map(([value, name]) => (
                <label
                  className="payment-choice"
                  htmlFor={"payment-" + value}
                  key={value}
                >
                  <span>{name}{value === "revolut" && <span className="payment-revolut-tag"> · @innav97</span>}</span>
                  <RadioGroupItem
                    id={"payment-" + value}
                    value={value}
                    aria-label={name}
                  />
                </label>
              ))}
            </RadioGroup>
            {attempted && paymentError && (
              <p className="checkout-error" id="payment-error" role="alert">
                {paymentError}
              </p>
            )}
          </fieldset>
          <Label className="checkout-field-title" htmlFor="checkout-wishes">
            {t("Пожелания", "Requests")}
          </Label>
          <Input
            type="text"
            className="checkout-wishes"
            id="checkout-wishes"
            name="wishes"
            placeholder={t("Например, позвоните перед доставкой", "For example, call before delivery")}
            value={wishes}
            onChange={(event) => setWishes(event.target.value)}
          />
          {checkout && open && <Turnstile ref={security} />}
        </form>
        <p className="checkout-message" role={sendError ? "alert" : "status"} data-error={sendError} hidden={!message}>
          {message}
        </p>
        <div className="cart-summary">
          <dl>
            <div>
              <dt>{t("Блюда", "Dishes")}</dt>
              <dd className="checkout-subtotal">
                {moneyLabel(basket.subtotal)}
              </dd>
            </div>
            <div>
              <dt>{t("Доставка", "Delivery")}</dt>
              <dd className="checkout-delivery">
                {zone ? moneyLabel(zone.fee_minor) : t("Укажите населённый пункт", "Enter your town or village")}
              </dd>
            </div>
            <div className="cart-cost">
              <dt>{t("Итого с доставкой", "Total with delivery")}</dt>
              <dd className="checkout-total">
                {total === null ? "—" : moneyLabel(total)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </ResponsiveSheet>
  );
}

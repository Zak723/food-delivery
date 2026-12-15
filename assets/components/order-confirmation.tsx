import { orderNumber } from "@/lib/order-number";
import { useRef, useState } from "react";
import { useLanguage } from "@/hooks/use-language";
import { t } from "@/lib/language";
import { dishName, timeNoteLabel, word } from "@/lib/i18n";
import { Dialog } from "radix-ui";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { amountRange, basketMeasures, moneyLabel } from "@/lib/menu";
import { receiptDate, receiptPayment, receiptText, type OrderReceipt } from "@/lib/order-receipt";

export function OrderConfirmation({ receipt, onClose }: { receipt: OrderReceipt; onClose: () => void }) {
  useLanguage();
  const heading = useRef<HTMLHeadingElement>(null);
  const sharingRef = useRef(false);
  const [sharing, setSharing] = useState(false);
  const [notice, setNotice] = useState("");
  const [manualCopy, setManualCopy] = useState(false);
  const { order } = receipt;
  const { sums, incomplete } = basketMeasures(order.items);
  const sharedText = receiptText(receipt);
  async function share() {
    if (sharingRef.current) return;
    sharingRef.current = true;
    setSharing(true);
    setNotice("");
    setManualCopy(false);
    try {
      if (navigator.share) {
        try {
          await navigator.share({ title: `${t("Заказ №", "Order No.")} ${orderNumber(receipt.id)}`, text: sharedText });
          return;
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(sharedText);
        setNotice(t("Детали заказа скопированы.", "Order details copied."));
      } catch {
        setManualCopy(true);
        setNotice(t("Скопируйте детали заказа из поля ниже.", "Copy the order details from the field below."));
      }
    } finally {
      sharingRef.current = false;
      setSharing(false);
    }
  }
  return (
    <Dialog.Root open onOpenChange={value => { if (!value) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="confirmation-overlay" />
        <Dialog.Content
          id="order-confirmation"
          className="order-confirmation"
          onOpenAutoFocus={event => { event.preventDefault(); heading.current?.focus({ preventScroll: true }); }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            const target = document.querySelector<HTMLElement>('.order-button:not([hidden])')
              || document.querySelector<HTMLElement>('.grid>article:not([hidden]) .product-open')
              || document.querySelector<HTMLElement>('.site-nav a[aria-current]');
            target?.focus({ preventScroll: true });
          }}
        >
          <div className="confirmation-body">
            <header className="confirmation-heading">
              {receipt.duplicate && <p className="confirmation-duplicate" role="status">{t("Такой заказ уже был отправлен. Показываем его детали — повторно отправлять не стали.", "This order has already been sent. Here are its details; we did not send it again.")}</p>}
              <span className="confirmation-check" aria-hidden="true"><Check size={30} strokeWidth={2} /></span>
              <Dialog.Title ref={heading} tabIndex={-1} className="confirmation-title">{t("Заказ отправлен", "Order sent")}</Dialog.Title>
              <Dialog.Description className="sr-only">{t("Детали отправленного заказа, доставка и оплата.", "Details of the order sent, delivery and payment.")}</Dialog.Description>
              {receipt.test && <Badge variant="secondary">{t("Тестовый заказ", "Test order")}</Badge>}
            </header>
            <section aria-labelledby="confirmation-items-title" className="confirmation-section">
              <h3 id="confirmation-items-title">{t("Номер заказа №", "Order No.")} {orderNumber(receipt.id)}</h3>
              <ul className="confirmation-items">
                {order.items.map((item, index) => (
                  <li className="confirmation-item" key={index}>
                    <div className="confirmation-item-heading"><h4>{dishName(item.product_id, item.product_name)}</h4><strong>{moneyLabel(item.price_minor * item.quantity)}</strong></div>
                    {item.variant_name !== "Порция" && <p>{word(item.variant_name)}</p>}
                    <p className="confirmation-item-meta">{item.quantity} × {moneyLabel(item.price_minor)}{item.portion ? " / " + amountRange(item.portion.min, item.portion.max, item.portion.unit) : t(" · фасовка не указана", " · pack size not specified")}</p>
                    {item.notes && <p className="confirmation-notes">{t("Пожелания к блюду", "Dish requests")}: {item.notes}</p>}
                  </li>
                ))}
              </ul>
              <div className="cart-summary confirmation-summary">
                <dl>
                  {!!sums.g.max && <div><dt>{t("Суммарный вес", "Total weight")}</dt><dd>{amountRange(sums.g.min, sums.g.max, "g")}</dd></div>}
                  {!!sums.ml.max && <div><dt>{t("Суммарный объём", "Total volume")}</dt><dd>{amountRange(sums.ml.min, sums.ml.max, "ml")}</dd></div>}
                  {!!sums.piece.max && <div><dt>{t("Штучные блюда", "Items sold by the piece")}</dt><dd>{amountRange(sums.piece.min, sums.piece.max, "piece")}</dd></div>}
                  <div><dt>{t("Блюда", "Dishes")}</dt><dd>{moneyLabel(order.subtotal_minor)}</dd></div>
                  <div><dt>{t("Доставка", "Delivery")}</dt><dd>{moneyLabel(order.delivery_fee_minor)}</dd></div>
                  <div className="cart-cost"><dt>{t("Итого", "Total")}</dt><dd>{moneyLabel(order.total_minor)}</dd></div>
                </dl>
                {incomplete && <p className="cart-summary-note">{t("Вес и объём рассчитаны по известной фасовке.", "Weight and volume are based on the known pack sizes.")}</p>}
              </div>
            </section>
            <section aria-labelledby="confirmation-delivery-title" className="confirmation-section">
              <h3 id="confirmation-delivery-title">{t("Доставка и оплата", "Delivery and payment")}</h3>
              <dl className="confirmation-details">
                <div><dt>{t("Имя", "Name")}</dt><dd>{order.customer.name || t("Не указано", "Not specified")}</dd></div>
                <div><dt>{t("Контакт", "Contact")}</dt><dd>{order.customer.contact.value}</dd></div>
                <div><dt>{t("Куда доставить", "Delivery address")}</dt><dd>{order.address}</dd></div>
                <div><dt>{t("Когда доставить", "Delivery day")}</dt><dd>{receiptDate(order.delivery_date)}<span className="confirmation-time">{timeNoteLabel(order.delivery_time_note)}</span></dd></div>
                <div><dt>{t("Способ оплаты", "Payment method")}</dt><dd>{receiptPayment(order.payment)}</dd></div>
                {order.courier_instructions && <div><dt>{t("Инструкции для курьера", "Instructions for the courier")}</dt><dd className="confirmation-notes">{order.courier_instructions}</dd></div>}
                {order.wishes && <div><dt>{t("Пожелания", "Requests")}</dt><dd className="confirmation-notes">{order.wishes}</dd></div>}
              </dl>
            </section>
            <p className="confirmation-share-status" role="status">{notice}</p>
            {manualCopy && <div className="confirmation-copy">
              <Label htmlFor="confirmation-copy">{t("Детали заказа для копирования", "Order details to copy")}</Label>
              <Textarea id="confirmation-copy" readOnly value={sharedText} rows={6} onFocus={event => event.currentTarget.select()} />
            </div>}
          </div>
          <footer className="confirmation-footer">
            {receipt.trackingUrl && <div className="confirmation-tracking">
              <Button asChild className="confirmation-telegram"><a href={receipt.trackingUrl} target="_blank" rel="noopener noreferrer">{t("ОТСЛЕЖИВАТЬ В TELEGRAM", "TRACK IN TELEGRAM")}</a></Button>
              <p>{t("Откройте бота и нажмите «Запустить», чтобы получать статусы заказа.", "Open the bot and press “Start” to get order updates.")}</p>
            </div>}
            <Button className="confirmation-share" variant="outline" disabled={sharing} onClick={share}><Share2 size={18} aria-hidden="true" />{t("Поделиться", "Share")}</Button>
            <Dialog.Close asChild><Button className="confirmation-close" variant="outline">{t("Закрыть", "Close")}</Button></Dialog.Close>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

import { useRef, useState } from "react";
import { Dialog } from "radix-ui";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { amountRange, basketMeasures, moneyLabel } from "@/lib/menu";
import { receiptDate, receiptPayment, receiptText, type OrderReceipt } from "@/lib/order-receipt";

export function OrderConfirmation({ receipt, onClose }: { receipt: OrderReceipt; onClose: () => void }) {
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
          await navigator.share({ title: `Заказ № ${receipt.id}`, text: sharedText });
          return;
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(sharedText);
        setNotice("Детали заказа скопированы.");
      } catch {
        setManualCopy(true);
        setNotice("Скопируйте детали заказа из поля ниже.");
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
              || document.querySelector<HTMLElement>('.grid>article:not([hidden])')
              || document.querySelector<HTMLElement>('.site-nav a[aria-current]');
            target?.focus({ preventScroll: true });
          }}
        >
          <div className="confirmation-body">
            <header className="confirmation-heading">
              {receipt.duplicate && <p className="confirmation-duplicate" role="status">Такой заказ уже был отправлен. Показываем его детали — повторно отправлять не стали.</p>}
              <span className="confirmation-check" aria-hidden="true"><Check size={30} strokeWidth={2} /></span>
              <Dialog.Title ref={heading} tabIndex={-1} className="confirmation-title">Заказ отправлен</Dialog.Title>
              <Dialog.Description className="confirmation-description">
                {receipt.test ? "Тестовый заказ отправлен в Telegram @zakharlobanov." : "Спасибо за заказ! Кухня свяжется с вами для подтверждения."}
              </Dialog.Description>
              {receipt.test && <Badge variant="secondary">Тестовый заказ</Badge>}
              <p className="confirmation-number">№ {receipt.id}</p>
            </header>
            <section aria-labelledby="confirmation-items-title" className="confirmation-section">
              <h3 id="confirmation-items-title">Ваш заказ</h3>
              <ul className="confirmation-items">
                {order.items.map((item, index) => (
                  <li className="confirmation-item" key={index}>
                    <div className="confirmation-item-heading"><h4>{item.product_name}</h4><strong>{moneyLabel(item.price_minor * item.quantity)}</strong></div>
                    {item.variant_name !== "Порция" && <p>{item.variant_name}</p>}
                    <p className="confirmation-item-meta">{item.quantity} × {moneyLabel(item.price_minor)}{item.portion ? " / " + amountRange(item.portion.min, item.portion.max, item.portion.unit) : " · фасовка не указана"}</p>
                    {item.notes && <p className="confirmation-notes">Пожелания к блюду: {item.notes}</p>}
                  </li>
                ))}
              </ul>
              <div className="cart-summary confirmation-summary">
                <dl>
                  {!!sums.g.max && <div><dt>Суммарный вес</dt><dd>{amountRange(sums.g.min, sums.g.max, "g")}</dd></div>}
                  {!!sums.ml.max && <div><dt>Суммарный объём</dt><dd>{amountRange(sums.ml.min, sums.ml.max, "ml")}</dd></div>}
                  {!!sums.piece.max && <div><dt>Штучные блюда</dt><dd>{amountRange(sums.piece.min, sums.piece.max, "piece")}</dd></div>}
                  <div><dt>Блюда</dt><dd>{moneyLabel(order.subtotal_minor)}</dd></div>
                  <div><dt>Доставка</dt><dd>{moneyLabel(order.delivery_fee_minor)}</dd></div>
                  <div className="cart-cost"><dt>Итого</dt><dd>{moneyLabel(order.total_minor)}</dd></div>
                </dl>
                {incomplete && <p className="cart-summary-note">Вес и объём рассчитаны по известной фасовке.</p>}
              </div>
            </section>
            <section aria-labelledby="confirmation-delivery-title" className="confirmation-section">
              <h3 id="confirmation-delivery-title">Доставка и оплата</h3>
              <dl className="confirmation-details">
                <div><dt>Имя</dt><dd>{order.customer.name || "Не указано"}</dd></div>
                <div><dt>Контакт</dt><dd>{order.customer.contact.value}</dd></div>
                <div><dt>Куда доставить</dt><dd>{order.address}</dd></div>
                <div><dt>Когда доставить</dt><dd>{receiptDate(order.delivery_date)}<span className="confirmation-time">{order.delivery_time_note}</span></dd></div>
                <div><dt>Способ оплаты</dt><dd>{receiptPayment(order.payment)}</dd></div>
                {order.courier_instructions && <div><dt>Инструкции для курьера</dt><dd className="confirmation-notes">{order.courier_instructions}</dd></div>}
                {order.wishes && <div><dt>Пожелания</dt><dd className="confirmation-notes">{order.wishes}</dd></div>}
              </dl>
            </section>
            <p className="confirmation-share-status" role="status">{notice}</p>
            {manualCopy && <div className="confirmation-copy">
              <Label htmlFor="confirmation-copy">Детали заказа для копирования</Label>
              <Textarea id="confirmation-copy" readOnly value={sharedText} rows={6} onFocus={event => event.currentTarget.select()} />
            </div>}
          </div>
          <footer className="confirmation-footer">
            {receipt.trackingUrl && <div className="confirmation-tracking">
              <Button asChild className="confirmation-telegram"><a href={receipt.trackingUrl} target="_blank" rel="noopener noreferrer">Следить за заказом в Telegram</a></Button>
              <p>Откройте бота и нажмите «Запустить», чтобы получать статусы заказа.</p>
            </div>}
            <Button className="confirmation-share" variant="outline" disabled={sharing} onClick={share}><Share2 size={18} aria-hidden="true" />Поделиться</Button>
            <Dialog.Close asChild><Button className="confirmation-close" variant="outline">Закрыть</Button></Dialog.Close>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

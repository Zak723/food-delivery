import { Icon } from "@/components/icon";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/hooks/use-language";
import { t } from "@/lib/language";
import type { BasketItem } from "@/lib/types";

export function CartItemNotes({ item, editing, disabled, onEdit, onCancel, onSave }: {
  item: BasketItem;
  editing: boolean;
  disabled: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (notes: string) => void;
}) {
  useLanguage();
  const [draft, setDraft] = useState(item.notes);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);
  function cancel() {
    onCancel();
    requestAnimationFrame(() => trigger.current?.focus());
  }
  return <div className="cart-notes">
    {!editing ? <div className={item.notes ? "cart-notes-summary" : undefined}>
      {item.notes && <p className="cart-notes-text">{t("Пожелания", "Requests")}: {item.notes}</p>}
      <Button ref={trigger} type="button" variant="ghost"
        className={`cart-notes-trigger${item.notes ? " cart-notes-edit" : ""}`}
        aria-label={item.notes ? t("Изменить", "Edit") : undefined}
        title={item.notes ? t("Изменить пожелание", "Edit request") : undefined}
        disabled={disabled} aria-expanded={false} aria-controls={id}
        onClick={() => { setDraft(item.notes); onEdit(); }}>
        <Icon src={item.notes ? "icons/pencil.svg" : "icons/message-square-plus.svg"} size={16} />
        {!item.notes && t("Добавить пожелание", "Add a request")}
      </Button>
    </div> : <div id={id} className="cart-notes-editor">
      <Label htmlFor={id + "-input"}>{t("Пожелания к блюду", "Dish requests")}</Label>
      {item.quantity > 1 && <p id={id + "-hint"} className="cart-notes-hint">
        {t(`Пожелание относится ко всем порциям в этой строке — ${item.quantity} шт. Для разных пожеланий добавьте блюдо отдельной строкой из меню.`,
          `The request applies to all ${item.quantity} portions in this row. For different requests, add the dish from the menu as a separate row.`)}
      </p>}
      <Input ref={input} type="text" id={id + "-input"} value={draft} maxLength={300}
        placeholder={t("Например, без лука", "For example, no onion")} aria-describedby={item.quantity > 1 ? id + "-hint" : undefined}
        onChange={event => setDraft(event.target.value)} />
      <div className="cart-notes-actions">
        <Button type="button" className="cart-notes-save" onClick={() => onSave(draft)}>{t("Сохранить", "Save")}</Button>
        <Button type="button" variant="ghost" onClick={cancel}>{t("Отмена", "Cancel")}</Button>
        {item.notes && <Button type="button" variant="ghost" className="cart-notes-delete"
          aria-label={t("Удалить пожелание", "Delete request")} title={t("Удалить пожелание", "Delete request")}
          onClick={() => onSave("")}>
          <Icon src="icons/trash.svg" size={16} />
        </Button>}
      </div>
    </div>}
  </div>;
}

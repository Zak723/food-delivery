import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { iconPath } from "@/lib/menu";
import type { BasketItem } from "@/lib/types";

export function CartItemNotes({ item, editing, disabled, onEdit, onCancel, onSave }: {
  item: BasketItem;
  editing: boolean;
  disabled: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: (notes: string) => void;
}) {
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
      {item.notes && <p className="cart-notes-text">Пожелания: {item.notes}</p>}
      <Button ref={trigger} type="button" variant="ghost"
        className={`cart-notes-trigger${item.notes ? " cart-notes-edit" : ""}`}
        aria-label={item.notes ? "Изменить" : undefined}
        title={item.notes ? "Изменить пожелание" : undefined}
        disabled={disabled} aria-expanded={false} aria-controls={id}
        onClick={() => { setDraft(item.notes); onEdit(); }}>
        <img src={iconPath(item.notes ? "icons/pencil.svg" : "icons/message-square-plus.svg")}
          alt="" aria-hidden="true" width={16} height={16} />
        {!item.notes && "Добавить пожелание"}
      </Button>
    </div> : <div id={id} className="cart-notes-editor">
      <Label htmlFor={id + "-input"}>Пожелания к блюду</Label>
      {item.quantity > 1 && <p id={id + "-hint"} className="cart-notes-hint">
        Пожелание относится ко всем порциям в этой строке — {item.quantity} шт.
        Для разных пожеланий добавьте блюдо отдельной строкой из меню.
      </p>}
      <Input ref={input} type="text" id={id + "-input"} value={draft} maxLength={300}
        placeholder="Например, без лука" aria-describedby={item.quantity > 1 ? id + "-hint" : undefined}
        onChange={event => setDraft(event.target.value)} />
      <div className="cart-notes-actions">
        <Button type="button" onClick={() => onSave(draft)}>Сохранить</Button>
        <Button type="button" variant="ghost" onClick={cancel}>Отмена</Button>
        {item.notes && <Button type="button" variant="ghost" className="cart-notes-delete"
          aria-label="Удалить пожелание" title="Удалить пожелание"
          onClick={() => onSave("")}>
          <img src={iconPath("icons/trash.svg")} alt="" aria-hidden="true" width={16} height={16} />
        </Button>}
      </div>
    </div>}
  </div>;
}

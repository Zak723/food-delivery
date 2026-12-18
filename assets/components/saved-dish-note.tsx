import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/hooks/use-language";
import { t } from "@/lib/language";
import type { BasketItem } from "@/lib/types";

/** A request already saved in the basket, shown in the dish sheet with edit and delete. */
export function SavedDishNote({ item, portions, editing, disabled, onEdit, onCancel, onSave }: {
  item: BasketItem;
  portions?: number;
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
  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);
  const label = t("Пожелание", "Request") + (portions ? ` (${portions} ${t("шт.", "pcs")})` : "");
  return <div className="saved-note" data-saved-note={item.notes}>
    {editing ? <>
      <label className="sr-only" htmlFor={id}>{t("Пожелания к блюду", "Dish requests")}</label>
      <Input ref={input} id={id} type="text" value={draft} maxLength={300}
        onChange={event => setDraft(event.target.value)}
        onKeyDown={event => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onSave(draft);
        }} />
      <div className="saved-note-actions">
        <Button type="button" className="saved-note-save" onClick={() => onSave(draft)}>{t("Сохранить", "Save")}</Button>
        <Button type="button" variant="ghost" className="saved-note-cancel" onClick={onCancel}>{t("Отмена", "Cancel")}</Button>
      </div>
    </> : <>
      <p className="saved-note-text"><b>{label}:</b> {item.notes}</p>
      <div className="saved-note-actions">
        <Button type="button" variant="ghost" className="saved-note-edit" disabled={disabled}
          onClick={() => { setDraft(item.notes); onEdit(); }}>
          <Icon src="icons/pencil.svg" size={16} />
          {t("Изменить пожелание", "Edit request")}
        </Button>
        <Button type="button" variant="ghost" className="saved-note-delete" disabled={disabled}
          aria-label={t("Удалить пожелание", "Delete request")} onClick={() => onSave("")}>
          <Icon src="icons/trash.svg" size={16} />
          {t("Удалить", "Delete")}
        </Button>
      </div>
    </>}
  </div>;
}

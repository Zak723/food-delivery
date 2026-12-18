import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import type { BasketItem } from "@/lib/types";
import { font, radius, space, useTheme } from "@/state/theme";
import { Icon } from "./icon";
import { t } from "@/state/language";
import { T, tap } from "./kit";

/** Add, edit or delete the wish for a basket row, as in the site's cart. */
export function CartNotes({ item, onSave }: { item: BasketItem; onSave: (notes: string) => void }) {
  const { theme } = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.notes);
  if (!editing) {
    return (
      <Pressable
        accessibilityRole="button" hitSlop={6}
        accessibilityLabel={item.notes ? `${t("Изменить пожелание", "Edit request")}: ${item.notes}` : t("Добавить пожелание к блюду", "Add a request for this dish")}
        onPress={() => { tap(); setDraft(item.notes); setEditing(true); }}
        style={styles.trigger}
      >
        <Icon name={item.notes ? "pencil" : "note"} size={16} color={item.notes ? theme.inkMuted : theme.select} />
        <T muted={!!item.notes} size={14} weight={item.notes ? "regular" : "medium"} style={[{ flex: 1 }, !item.notes && { color: theme.select }]} numberOfLines={3}>
          {item.notes ? `${t("Пожелание", "Request")}: ${item.notes}` : t("Добавить пожелание", "Add a request")}
        </T>
      </Pressable>
    );
  }
  const save = (value: string) => { tap(); onSave(value); setEditing(false); };
  return (
    <View style={{ gap: space[2], marginTop: space[2] }}>
      {item.quantity > 1 ? (
        <T muted size={13}>{t(`Пожелание относится ко всем порциям в этой строке — ${item.quantity} шт. Для разных пожеланий добавьте блюдо отдельной строкой из меню.`, `The request applies to all ${item.quantity} portions in this row. For different requests, add the dish from the menu as a separate row.`)}</T>
      ) : null}
      <TextInput
        value={draft} onChangeText={setDraft} maxLength={300} autoFocus multiline
        placeholder={t("Например, без лука", "For example, no onion")} placeholderTextColor={theme.inkMuted} accessibilityLabel={t("Пожелания к блюду", "Dish requests")}
        style={[styles.input, { color: theme.ink, borderColor: theme.line, backgroundColor: theme.bg, fontFamily: font.regular }]}
      />
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={() => save(draft)} style={[styles.action, { backgroundColor: theme.select }]}>
          <T weight="semibold" size={15} style={{ color: theme.onBrand }}>{t("Сохранить", "Save")}</T>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => setEditing(false)} style={styles.action}>
          <T weight="medium" size={15}>{t("Отмена", "Cancel")}</T>
        </Pressable>
        {item.notes ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t("Удалить пожелание", "Delete request")} onPress={() => save("")} style={[styles.action, { marginLeft: "auto" }]}>
            <Icon name="trash" size={18} color={theme.inkMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: space[2], paddingVertical: 4 },
  input: { minHeight: 64, borderWidth: 1, borderRadius: radius.md, padding: space[3], fontSize: 16, textAlignVertical: "top" },
  actions: { flexDirection: "row", alignItems: "center", gap: space[2] },
  action: { minHeight: 40, paddingHorizontal: space[4], borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
});

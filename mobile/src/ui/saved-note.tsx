import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import type { BasketItem } from "@/lib/types";
import { t } from "@/state/language";
import { font, radius, space, useTheme } from "@/state/theme";
import { Icon } from "./icon";
import { T, tap } from "./kit";

/** A request already saved for portions in the basket, shown in the dish sheet: «Изменить пожелание» and «Удалить». */
export function SavedNote({ item, portions, onSave }: { item: BasketItem; portions?: number; onSave: (notes: string) => void }) {
  const { theme } = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.notes);
  const save = (value: string) => { tap(); onSave(value); setEditing(false); };
  return (
    <View style={[styles.box, { backgroundColor: theme.surfaceSunken }]}>
      {editing ? (
        <>
          <TextInput
            value={draft} onChangeText={setDraft} maxLength={300} multiline autoFocus
            accessibilityLabel={t("Пожелания к блюду", "Dish requests")}
            style={[styles.input, { color: theme.ink, borderColor: theme.lineStrong, backgroundColor: theme.surface, fontFamily: font.regular }]}
          />
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={() => save(draft)} style={[styles.save, { backgroundColor: theme.select }]}>
              <T weight="semibold" size={15} style={{ color: theme.onBrand }}>{t("Сохранить", "Save")}</T>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => { setDraft(item.notes); setEditing(false); }} style={styles.link}>
              <T weight="medium" size={15}>{t("Отмена", "Cancel")}</T>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <T size={15}>
            <T size={15} weight="semibold">{t("Пожелание", "Request")}{portions ? ` (${portions} ${t("шт.", "pcs")})` : ""}: </T>
            {item.notes}
          </T>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" hitSlop={6} onPress={() => { tap(); setDraft(item.notes); setEditing(true); }} style={styles.link}>
              <Icon name="pencil" size={16} color={theme.select} />
              <T weight="semibold" size={14} style={{ color: theme.select }}>{t("Изменить пожелание", "Edit request")}</T>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t("Удалить пожелание", "Delete request")} hitSlop={6} onPress={() => save("")} style={styles.link}>
              <Icon name="trash" size={16} color={theme.dangerSoftInk} />
              <T weight="semibold" size={14} style={{ color: theme.dangerSoftInk }}>{t("Удалить", "Delete")}</T>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, padding: space[3], gap: space[2] },
  actions: { flexDirection: "row", alignItems: "center", gap: space[4], flexWrap: "wrap" },
  link: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36 },
  save: { minHeight: 40, paddingHorizontal: space[4], borderRadius: 999, alignItems: "center", justifyContent: "center" },
  input: { minHeight: 64, borderWidth: 1, borderRadius: radius.md, padding: space[3], fontSize: 16, textAlignVertical: "top" },
});

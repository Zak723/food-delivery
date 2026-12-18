import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import russian from "@content/information.json";
import english from "@content/information.en.json";
import { locale, t, useLanguage } from "@/state/language";
import { radius, space, useTheme } from "@/state/theme";
import { Icon } from "@/ui/icon";
import { T, tap } from "@/ui/kit";

/** The site's «Доставка и оплата» page, with the allergen notice. */
export default function Info() {
  useLanguage();
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const info = t(russian, { ...russian, ...english } as typeof russian);
  const updated = new Intl.DateTimeFormat(locale(), { timeZone: "UTC" }).format(new Date(info.allergens.updated_on + "T12:00:00Z"));
  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={{ padding: space[4], gap: space[4], paddingBottom: space[7] }}>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
        <T weight="bold" size={20}>{info.delivery.heading}</T>
        {info.delivery.paragraphs.map((paragraph, i) => <T key={i} size={16} style={{ lineHeight: 24 }}>{paragraph}</T>)}
      </View>
      <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line, gap: 0 }]}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => { tap(); setOpen(o => !o); }} style={styles.summary}>
          <T weight="semibold" size={16} style={{ flex: 1 }}>{info.allergens.title}</T>
          <View style={{ transform: [{ rotate: open ? "90deg" : "-90deg" }] }}><Icon name="back" size={20} color={theme.inkMuted} /></View>
        </Pressable>
        {open ? (
          <View style={{ gap: space[3], marginTop: space[3] }}>
            <T muted size={15}>{info.allergens.disclaimer}</T>
            <T muted size={15}>{info.allergens.notice}</T>
            <T muted size={14}>{t("Обновлено", "Updated")} {updated}</T>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space[4], gap: space[3] },
  summary: { flexDirection: "row", alignItems: "center", gap: space[3] },
});

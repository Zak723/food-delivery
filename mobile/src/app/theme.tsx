import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { space, themeIds, themes, useTheme } from "@/state/theme";
import { Choice, T } from "@/ui/kit";

export default function ThemePicker() {
  const { id, setTheme, theme } = useTheme();
  const router = useRouter();
  return (
    <View style={[styles.wrap, { backgroundColor: theme.bg }]} accessibilityRole="radiogroup">
      <View style={styles.grid}>
        {themeIds.map(themeId => {
          const t = themes[themeId];
          return (
            <Choice key={themeId} label={t.name} selected={themeId === id} style={styles.cell} onPress={() => { setTheme(themeId); router.back(); }}>
              <View style={[styles.preview, { backgroundColor: t.bg, borderColor: t.line }]}>
                <View style={[styles.dot, { backgroundColor: t.ornament1 }]} />
                <View style={[styles.dot, { backgroundColor: t.ornament2 }]} />
                <View style={[styles.dot, { backgroundColor: t.brand }]} />
              </View>
              <T weight="semibold" size={16} style={{ marginTop: space[2] }}>{t.name}</T>
            </Choice>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: space[4] },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space[3] },
  cell: { width: "47%" },
  preview: { height: 56, borderRadius: 10, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  dot: { width: 18, height: 18, borderRadius: 9 },
});

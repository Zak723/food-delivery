import { Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from "react-native";
import * as Haptics from "expo-haptics";
import { font, radius, space, useTheme } from "@/state/theme";
import { Icon, type IconName } from "./icon";
import { t } from "@/state/language";

export const tap = () => { Haptics.selectionAsync().catch(() => {}); };

export function T({ style, muted, weight = "regular", size = 16, children, ...rest }: Omit<TextProps, "style"> & {
  style?: StyleProp<TextStyle>; muted?: boolean; weight?: keyof typeof font; size?: number; children: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <Text {...rest} style={[{ color: muted ? theme.inkMuted : theme.ink, fontFamily: font[weight], fontSize: size, lineHeight: Math.round(size * 1.35) }, style]}>
      {children}
    </Text>
  );
}

export function Button({ label, onPress, variant = "brand", disabled, icon, style, accessibilityLabel }: {
  label: string; onPress: () => void; variant?: "brand" | "ghost" | "outline"; disabled?: boolean; icon?: IconName;
  style?: StyleProp<ViewStyle>; accessibilityLabel?: string;
}) {
  const { theme } = useTheme();
  const bg = variant === "brand" ? theme.brand : "transparent";
  const fg = variant === "brand" ? "#ffffff" : theme.ink;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ disabled }}
      disabled={disabled} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [styles.button, {
        backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        borderWidth: variant === "outline" ? 1 : 0, borderColor: theme.lineStrong,
      }, style]}
    >
      {icon && <Icon name={icon} color={fg} size={20} />}
      <Text style={{ color: fg, fontFamily: font.semibold, fontSize: 17 }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function RoundButton({ icon, onPress, label, filled, size = 40, disabled }: {
  icon: IconName; onPress: () => void; label: string; filled?: boolean; size?: number; disabled?: boolean;
} & Pick<PressableProps, "disabled">) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={6}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({
        width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center",
        backgroundColor: filled ? theme.brand : theme.surface, borderWidth: filled ? 0 : 1, borderColor: theme.line,
        opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
      })}
    >
      <Icon name={icon} size={size * 0.5} color={filled ? "#ffffff" : theme.ink} />
    </Pressable>
  );
}

export function Stepper({ value, onChange, min = 0, label }: { value: number; onChange: (delta: number) => void; min?: number; label: string }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.stepper, { backgroundColor: theme.surfaceSunken }]}>
      <RoundButton icon="minus" size={36} label={`${t("Уменьшить количество", "Decrease quantity")}: ${label}`} disabled={value <= min} onPress={() => onChange(-1)} />
      <T weight="semibold" style={{ minWidth: 28, textAlign: "center" }} size={17}>{value}</T>
      <RoundButton icon="plus" size={36} label={`${t("Увеличить количество", "Increase quantity")}: ${label}`} disabled={value >= 99} onPress={() => onChange(1)} />
    </View>
  );
}

export function Choice({ selected, onPress, children, style, label }: {
  selected: boolean; onPress: () => void; children: React.ReactNode; style?: StyleProp<ViewStyle>; label: string;
}) {
  const { theme } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ selected }} accessibilityLabel={label}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [{
        borderRadius: radius.lg, borderWidth: selected ? 2 : 1, padding: selected ? space[3] - 1 : space[3],
        borderColor: selected ? theme.select : theme.line, backgroundColor: selected ? theme.selectSoft : theme.surface,
        opacity: pressed ? 0.85 : 1,
      }, style]}
    >
      {children}
    </Pressable>
  );
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <T weight="semibold" size={18} style={{ marginBottom: space[3] }}>{children}</T>;
}

const styles = StyleSheet.create({
  button: { minHeight: 54, borderRadius: radius.pill, paddingHorizontal: space[5], flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space[2] },
  stepper: { flexDirection: "row", alignItems: "center", gap: space[2], borderRadius: radius.pill, padding: 4 },
});

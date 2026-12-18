import { View } from "react-native";
import { Image } from "expo-image";
import { menuAsset } from "@/lib/config";
import type { Product } from "@/lib/types";
import { useTheme } from "@/state/theme";
import { Ornament } from "./ornament";

/** Site's .dish-photo--placeholder: no illustration yet, so the category icon with the theme ornament along the top and bottom edges. */
export function DishPlaceholder({ product, width, height, radius, icon }: {
  product: Product; width: number; height: number; radius: number; icon: number;
}) {
  const { theme } = useTheme();
  const category = product.category_ids[0];
  return (
    <View style={{ width, height, borderRadius: radius, overflow: "hidden", backgroundColor: theme.surfaceSunken, justifyContent: "space-between", alignItems: "center" }}>
      <Ornament width={width} />
      {category ? <Image source={menuAsset(`icons/${category}.svg`)} style={{ width: icon, height: icon }} tintColor={theme.brand} contentFit="contain" /> : <View />}
      <Ornament width={width} flip />
    </View>
  );
}

import { type AndroidSymbol, type SFSymbol, SymbolView } from "expo-symbols";
import type { ColorValue } from "react-native";

import { symbolProps } from "@/lib/symbols";

type IconProps = {
  /** SF Symbol on iPhone. */
  sf: SFSymbol;
  /** Material Symbol on Android and in the browser. */
  android: AndroidSymbol;
  size?: number;
  color: ColorValue;
};

export function Icon({ sf, android, size = 22, color }: IconProps) {
  return <SymbolView {...symbolProps(sf, { android })} size={size} tintColor={color} />;
}

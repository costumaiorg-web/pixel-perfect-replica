import { Text, View } from "react-native";

import { displayFont, useThemeColors } from "@/lib/theme";

/** The name as a marquee sign: MEME in the ink, NOVA lit in the sign's color. */
export function Wordmark({ size = 34 }: { size?: number }) {
  const colors = useThemeColors();
  const style = { fontFamily: displayFont, fontSize: size, lineHeight: size * 1.2, letterSpacing: size * 0.02 };
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="MemeNova" style={{ flexDirection: "row" }}>
      <Text style={[style, { color: colors.foreground }]}>MEME</Text>
      <Text style={[style, { color: colors.primary }]}>NOVA</Text>
    </View>
  );
}

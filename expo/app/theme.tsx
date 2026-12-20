import type { GestureResponderEvent } from "react-native";
import { Pressable, ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { startFlood } from "@/lib/flood";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useReduceMotion } from "@/lib/motion";
import { COLOR_SETS, randomSeed, SWATCHES, type ThemeSeed } from "@/lib/palette";
import { type Appearance, type Settings, updateSettings, useStore } from "@/lib/store";
import { displayFont, hairline, space, themeFor, themeIds, themes, useAppColorScheme, useThemeColors } from "@/lib/theme";

const APPEARANCES: { label: string; value: Appearance }[] = [
  { label: "System", value: "system" },
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
];

const ROLES: { key: keyof ThemeSeed; label: string }[] = [
  { key: "primary", label: "Main color" },
  { key: "accent", label: "Second color" },
  { key: "ground", label: "Background tint" },
];

function Heading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase text-muted-foreground">
      {children}
    </Text>
  );
}

export default function ColorsScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const scheme = useAppColorScheme();
  const reduceMotion = useReduceMotion();
  const settings = useStore((state) => state.settings);
  const still = settings.fastMode || reduceMotion;

  // The new colors pour out from the finger; Fast Mode and Reduce Motion switch at once.
  const choose = (patch: Pick<Partial<Settings>, "themeId" | "custom">, event: GestureResponderEvent) => {
    tick();
    if (still) {
      updateSettings(patch);
      return;
    }
    const pair = themeFor(patch.themeId ?? settings.themeId, patch.custom ?? settings.custom);
    startFlood(pair, event.nativeEvent.pageX, event.nativeEvent.pageY, () => updateSettings(patch));
  };

  const tile = (id: string, name: string, event?: undefined) => {
    const swatch = themeFor(id, settings.custom)[scheme];
    const selected = settings.themeId === id;
    return (
      <Pressable
        key={id}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${name} colors`}
        onPress={(e) => choose({ themeId: id }, e)}
        className="min-h-[84px] items-center justify-center gap-stack rounded-card active:opacity-70"
        style={{
          width: "47.5%",
          backgroundColor: swatch.background,
          borderWidth: selected ? 3 : hairline,
          borderColor: selected ? colors.primary : colors.border,
        }}
      >
        <View className="flex-row gap-inline">
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: swatch.primary }} />
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: swatch.accent }} />
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: swatch.card, borderWidth: hairline, borderColor: swatch.border }} />
        </View>
        <RNText style={{ fontFamily: displayFont, fontSize: 17, lineHeight: 22, letterSpacing: 0.4, color: swatch.foreground }}>
          {name.toUpperCase()}
        </RNText>
      </Pressable>
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.group }]}
    >
      <View style={{ gap: space.item }}>
        <Heading>Themes</Heading>
        <View className="flex-row flex-wrap justify-between gap-y-item">{themeIds.map((id) => tile(id, themes[id].name))}</View>
      </View>

      <View style={{ gap: space.item }}>
        <Heading>Color sets</Heading>
        <View className="flex-row flex-wrap justify-between gap-y-item">{COLOR_SETS.map((set) => tile(set.id, set.name))}</View>
        <Button variant="tinted" className="min-h-[52px]" onPress={(e) => choose({ themeId: "custom", custom: randomSeed() }, e)}>
          Surprise me
        </Button>
      </View>

      <View style={{ gap: space.inset }}>
        <Heading>Your own colors</Heading>
        {ROLES.map((role) => (
          <View key={role.key} style={{ gap: space.stack }}>
            <Text className="text-[15px] font-semibold">{role.label}</Text>
            <View className="flex-row flex-wrap">
              {SWATCHES.map((hex) => {
                const selected = settings.themeId === "custom" && settings.custom[role.key] === hex;
                return (
                  <Pressable
                    key={hex}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${role.label} ${hex}`}
                    onPress={(e) => choose({ themeId: "custom", custom: { ...settings.custom, [role.key]: hex } }, e)}
                    className="h-[48px] w-[48px] items-center justify-center active:opacity-70"
                  >
                    <View
                      style={{
                        width: selected ? 40 : 32,
                        height: selected ? 40 : 32,
                        borderRadius: 20,
                        backgroundColor: hex,
                        borderWidth: selected ? 3 : 0,
                        borderColor: colors.foreground,
                      }}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: space.item }}>
        <Heading>Light or dark</Heading>
        <SegmentedControl options={APPEARANCES} value={settings.appearance} onChange={(appearance) => updateSettings({ appearance })} />
      </View>
    </ScrollView>
  );
}

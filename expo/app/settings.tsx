import { useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl, Stepper, Toggle } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { type ExportFormat, updateSettings, useStore } from "@/lib/store";
import { space } from "@/lib/theme";

const FORMATS: { label: string; value: ExportFormat }[] = [
  { label: "WebP sticker", value: "webp" },
  { label: "PNG", value: "png" },
];

export default function ExportDefaultsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const settings = useStore((state) => state.settings);

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.group }]}
    >
      <View style={{ gap: space.item }}>
        <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase text-muted-foreground">
          Sticker format
        </Text>
        <SegmentedControl options={FORMATS} value={settings.exportFormat} onChange={(exportFormat) => updateSettings({ exportFormat })} />
        <Text className="text-[15px] leading-[20px] text-muted-foreground">
          {settings.exportFormat === "webp"
            ? "512 x 512 and under 100 KB, the size WhatsApp takes."
            : "Transparent PNG, for TikTok and other editors."}
        </Text>
      </View>

      <View style={{ gap: space.item }}>
        <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase text-muted-foreground">
          New stickers start with
        </Text>
        <Toggle label="White outline" value={settings.outline} onChange={(outline) => updateSettings({ outline })} />
        {settings.outline ? (
          <Stepper
            label="Outline width"
            value={settings.outlineWidth}
            min={2}
            max={20}
            step={2}
            onChange={(outlineWidth) => updateSettings({ outlineWidth })}
            format={(value) => `${value} px`}
          />
        ) : null}
      </View>

      <View style={{ gap: space.item }}>
        <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase text-muted-foreground">
          Motion
        </Text>
        <Toggle
          label="Fast mode"
          detail="Skips the search intro"
          value={settings.fastMode}
          onChange={(fastMode) => updateSettings({ fastMode })}
        />
        <Button
          variant="tinted"
          onPress={() => {
            updateSettings({ onboarded: false });
            router.dismissTo("/");
          }}
        >
          Replay the opening
        </Button>
      </View>
    </ScrollView>
  );
}

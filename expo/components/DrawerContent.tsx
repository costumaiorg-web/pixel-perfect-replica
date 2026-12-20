import { useRouter } from "expo-router";
import type { AndroidSymbol, SFSymbol } from "expo-symbols";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl, Toggle } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { type Appearance, getHistory, setHistory, updateSettings, useStore } from "@/lib/store";
import { space, useThemeColors } from "@/lib/theme";

import { Icon } from "./Icon";
import { Wordmark } from "./Wordmark";

type DrawerContentProps = {
  onClose: () => void;
  onSearch: (query: string) => void;
};

type Place = { href: "/library" | "/theme" | "/settings" | "/legal" | "/account" | "/creators" | "/notifications"; label: string; sf: SFSymbol; android: AndroidSymbol };

const PLACES: Place[] = [
  { href: "/account", label: "My profile", sf: "person.crop.circle", android: "account_circle" },
  { href: "/library", label: "My library", sf: "heart", android: "favorite" },
  { href: "/creators", label: "Creators", sf: "person.2", android: "group" },
  { href: "/notifications", label: "Notifications", sf: "bell", android: "notifications" },
  { href: "/theme", label: "Colors", sf: "paintpalette", android: "palette" },
  { href: "/settings", label: "Export defaults", sf: "square.and.arrow.up", android: "ios_share" },
  { href: "/legal", label: "Legal & sources", sf: "doc.text", android: "description" },
];

const APPEARANCES: { label: string; value: Appearance }[] = [
  { label: "System", value: "system" },
  { label: "Light", value: "light" },
  { label: "Dark", value: "dark" },
];

/** The slide-out drawer: places, the theme, motion, and past searches one tap from running again. */
export function DrawerContent({ onClose, onSearch }: DrawerContentProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const settings = useStore((state) => state.settings);
  const history = useStore((state) => state.history);

  const clearHistory = () => {
    const before = getHistory();
    setHistory([]);
    toast.show({ message: "Search history cleared", action: { label: "Undo", onPress: () => setHistory(before) } });
  };

  const header = (
    <View style={{ gap: space.group }}>
      <Wordmark size={34} />

      <View>
        {PLACES.map((place) => (
          <Pressable
            key={place.href}
            accessibilityRole="button"
            onPress={() => {
              onClose();
              router.push(place.href);
            }}
            className="min-h-[52px] flex-row items-center gap-item active:opacity-60"
          >
            <Icon sf={place.sf} android={place.android} color={colors.foreground} />
            <Text className="flex-1 text-[17px]">{place.label}</Text>
            <Icon sf="chevron.right" android="chevron_right" size={16} color={colors.mutedForeground} />
          </Pressable>
        ))}
      </View>

      <View style={{ gap: space.item }}>
        <Text accessibilityRole="header" className="text-[13px] font-semibold uppercase text-muted-foreground">
          Light or dark
        </Text>
        <SegmentedControl
          options={APPEARANCES}
          value={settings.appearance}
          onChange={(appearance) => updateSettings({ appearance })}
        />
      </View>

      <Toggle
        label="Fast mode"
        detail="Skips the search intro"
        value={settings.fastMode}
        onChange={(fastMode) => updateSettings({ fastMode })}
      />

      <View className="flex-row items-center">
        <Text accessibilityRole="header" className="flex-1 text-[13px] font-semibold uppercase text-muted-foreground">
          Search history
        </Text>
        {history.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search history"
            onPress={clearHistory}
            className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-60"
          >
            <Text className="text-[15px] font-semibold text-primary">Clear</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <FlatList
      className="flex-1 bg-background"
      data={history}
      keyExtractor={(item) => item}
      ListHeaderComponent={header}
      ListEmptyComponent={<Text className="text-[15px] text-muted-foreground">Searches you run show up here.</Text>}
      contentContainerStyle={{
        paddingTop: insets.top + space.inset,
        paddingBottom: insets.bottom + space.group,
        paddingHorizontal: space.margin,
      }}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Search ${item} again`}
          onPress={() => {
            onClose();
            onSearch(item);
          }}
          className="min-h-[48px] flex-row items-center gap-item active:opacity-60"
        >
          <Icon sf="clock" android="history" size={18} color={colors.mutedForeground} />
          <Text className="flex-1 text-[17px]" numberOfLines={1}>
            {item}
          </Text>
        </Pressable>
      )}
    />
  );
}

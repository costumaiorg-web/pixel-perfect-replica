import { Linking, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

const SOURCES = [
  {
    name: "Imgflip",
    url: "https://imgflip.com/api",
    note: "Popular meme templates through Imgflip's public list. The original pictures may belong to their creators.",
  },
  {
    name: "Openverse",
    url: "https://openverse.org",
    note: "Openly licensed pictures, with safe search on. Each one shows its Creative Commons license and creator.",
  },
  {
    name: "Wikimedia Commons",
    url: "https://commons.wikimedia.org",
    note: "Free pictures, GIFs and transparent cutouts, in Hebrew and English. Each one shows its license.",
  },
];

export default function LegalScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.group }]}
    >
      <View style={{ gap: space.item }}>
        <Text accessibilityRole="header" className="text-[22px] font-bold leading-[28px]">
          Where pictures come from
        </Text>
        {SOURCES.map((source) => (
          <View key={source.name} style={{ gap: space.inline }}>
            <Text className="text-[17px] font-semibold">{source.name}</Text>
            <Text className="text-[15px] leading-[20px] text-muted-foreground">{source.note}</Text>
            <Button variant="ghost" className="items-start px-0" onPress={() => void Linking.openURL(source.url)}>
              {`Visit ${source.name}`}
            </Button>
          </View>
        ))}
      </View>

      <View style={{ gap: space.stack }}>
        <Text accessibilityRole="header" className="text-[22px] font-bold leading-[28px]">
          Credit and licenses
        </Text>
        <Text className="text-[17px] leading-[22px]">
          Every picture keeps its source, a link back and its license. You'll find them under the picture when you open it. Check the
          license before you reuse a picture outside a chat.
        </Text>
      </View>

      <View style={{ gap: space.stack }}>
        <Text accessibilityRole="header" className="text-[22px] font-bold leading-[28px]">
          Report or remove a picture
        </Text>
        <Text className="text-[17px] leading-[22px]">
          If a picture is yours, shows you, or shouldn't be here, open it and choose Report picture. Reports need no account. A picture
          that is removed stops appearing in search.
        </Text>
      </View>

      <View style={{ gap: space.stack }}>
        <Text accessibilityRole="header" className="text-[22px] font-bold leading-[28px]">
          No ads
        </Text>
        <Text className="text-[17px] leading-[22px]">MemeNova shows no banners, no pop-ups and no video ads.</Text>
      </View>
    </ScrollView>
  );
}

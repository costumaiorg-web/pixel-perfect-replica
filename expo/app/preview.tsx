import { Image } from "expo-image";
import { useRouter } from "expo-router";
import type { AndroidSymbol, SFSymbol } from "expo-symbols";
import { useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/Icon";
import { EmptyState } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { copyImage, copyText, saveImage, shareImage } from "@/lib/files";
import { success, tick } from "@/lib/haptics";
import { fileNameFor, loadImage, type LoadedImage, typeLabel } from "@/lib/memes";
import { toggleFavorite, useCurrentAsset, useStore } from "@/lib/store";
import { hairline, space, useThemeColors } from "@/lib/theme";

type Action = "save" | "copy" | "share";

const ACTIONS: { key: Action; label: string; busy: string; sf: SFSymbol; android: AndroidSymbol }[] = [
  { key: "save", label: "Download", busy: "Saving", sf: "square.and.arrow.down", android: "download" },
  { key: "copy", label: "Copy", busy: "Copying", sf: "doc.on.doc", android: "content_copy" },
  { key: "share", label: "Share", busy: "Opening", sf: "square.and.arrow.up", android: "ios_share" },
];

export default function PreviewSheet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const asset = useCurrentAsset();
  const favorite = useStore((state) => (asset ? state.favorites.some((item) => item.id === asset.id) : false));
  const [busy, setBusy] = useState<Action | null>(null);

  if (!asset) return <EmptyState title="No picture selected" />;

  const ratio = asset.width > 0 && asset.height > 0 ? Math.min(1.8, Math.max(0.7, asset.width / asset.height)) : 1;

  const act = async (action: Action) => {
    if (busy) return;
    setBusy(action);
    try {
      const image: LoadedImage = await loadImage(asset);
      const name = fileNameFor(asset.title, image.mime);
      if (action === "save") {
        const outcome = await saveImage(image.base64, image.mime, name);
        if (outcome === "saved") success();
        toast.show({
          message:
            outcome === "saved"
              ? "Saved to your photos"
              : outcome === "denied"
                ? "Photo access is off. Allow it in Settings to save."
                : "Saving isn't available on this phone yet.",
        });
      } else if (action === "share") {
        const outcome = await shareImage(image.base64, image.mime, name);
        if (outcome === "unavailable") toast.show({ message: "Sharing isn't available on this phone yet." });
      } else {
        const copied = await copyImage(image.base64, image.mime);
        if (copied === "copied") {
          toast.show({ message: "Picture copied" });
        } else {
          const link = await copyText(asset.imageUrl);
          toast.show({ message: link === "copied" ? "Link copied (this format can't be copied as a picture)" : "Copying isn't available on this phone yet." });
        }
      }
    } catch {
      toast.show({ message: "That picture didn't load. Try again." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ padding: space.margin, paddingBottom: insets.bottom + space.group, gap: space.inset }}
    >
      <View className="flex-row items-center justify-between">
        <View className="rounded-full bg-secondary px-item py-inline">
          <Text className="text-[13px] font-bold text-secondary-foreground">{typeLabel(asset.type)}</Text>
        </View>
        <View className="flex-row">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={favorite ? "Remove from favorites" : "Add to favorites"}
            accessibilityState={{ selected: favorite }}
            onPress={() => {
              tick();
              toggleFavorite(asset);
            }}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:bg-secondary"
          >
            <Icon sf={favorite ? "heart.fill" : "heart"} android="favorite" color={favorite ? colors.primary : colors.foreground} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => router.back()}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full active:bg-secondary"
          >
            <Icon sf="xmark" android="close" color={colors.foreground} />
          </Pressable>
        </View>
      </View>

      <View
        className="overflow-hidden rounded-card bg-secondary"
        style={{ aspectRatio: ratio, borderWidth: hairline, borderColor: colors.border }}
      >
        <Image source={{ uri: asset.imageUrl }} placeholder={{ uri: asset.thumbUrl }} style={{ flex: 1 }} contentFit="contain" transition={200} accessibilityLabel={asset.title} />
      </View>

      <View style={{ gap: space.inline }}>
        <Text className="text-[22px] font-bold leading-[28px]">{asset.title}</Text>
        <Text className="text-[15px] leading-[20px] text-muted-foreground">{asset.sourceName}</Text>
        <Text className="text-[15px] leading-[20px] text-muted-foreground">{asset.licenseOrAttribution}</Text>
      </View>

      <View className="flex-row gap-stack">
        {ACTIONS.map((action) => (
          <Pressable
            key={action.key}
            accessibilityRole="button"
            accessibilityState={{ busy: busy === action.key }}
            onPress={() => void act(action.key)}
            className="min-h-[68px] flex-1 items-center justify-center gap-inline rounded-control bg-secondary active:opacity-70"
          >
            <Icon sf={action.sf} android={action.android} color={colors.foreground} />
            <Text className="text-[13px] font-semibold text-secondary-foreground">
              {busy === action.key ? action.busy : action.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Button className="min-h-[52px]" onPress={() => router.replace("/editor")}>
        Open in sticker editor
      </Button>

      <View className="flex-row gap-stack">
        <Button variant="ghost" className="flex-1" onPress={() => void Linking.openURL(asset.sourceUrl)}>
          View source
        </Button>
        <Button variant="ghost" className="flex-1" onPress={() => router.push("/report")}>
          Report picture
        </Button>
      </View>
    </ScrollView>
  );
}

import { Image } from "expo-image";
import { memo } from "react";
import { Pressable, Text, View } from "react-native";

import { type MemeAsset, typeLabel } from "@/lib/memes";
import { hairline, useThemeColors } from "@/lib/theme";

import { Icon } from "./Icon";

/** A tile keeps the picture's own shape, within limits that keep a row readable. */
export function tileWidth(asset: MemeAsset, height: number): number {
  const ratio = asset.width > 0 && asset.height > 0 ? asset.width / asset.height : 1;
  return Math.round(height * Math.min(1.5, Math.max(0.72, ratio)));
}

type MemeTileProps = {
  asset: MemeAsset;
  height: number;
  /** Set in a grid, where the column decides the width. */
  width?: number;
  favorite: boolean;
  onOpen: (asset: MemeAsset) => void;
  onToggleFavorite: (asset: MemeAsset) => void;
};

export const MemeTile = memo(function MemeTile({ asset, height, width, favorite, onOpen, onToggleFavorite }: MemeTileProps) {
  const colors = useThemeColors();
  const label = typeLabel(asset.type);
  return (
    <View style={{ width: width ?? tileWidth(asset, height), height }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${asset.title}, ${label.toLowerCase()} from ${asset.sourceName}`}
        onPress={() => onOpen(asset)}
        className="flex-1 overflow-hidden rounded-card bg-secondary active:opacity-80"
        style={{ borderWidth: hairline, borderColor: colors.border }}
      >
        <Image
          source={{ uri: asset.thumbUrl }}
          style={{ flex: 1 }}
          contentFit={asset.type === "cutout" ? "contain" : "cover"}
          transition={200}
          recyclingKey={asset.id}
        />
        <View className="absolute bottom-stack left-stack rounded-full bg-card/90 px-stack py-inline">
          <Text className="text-[11px] font-bold text-card-foreground" style={{ letterSpacing: 0.6 }}>
            {label}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={favorite ? `Remove ${asset.title} from favorites` : `Add ${asset.title} to favorites`}
        accessibilityState={{ selected: favorite }}
        onPress={() => onToggleFavorite(asset)}
        className="absolute right-0 top-0 min-h-[44px] min-w-[44px] items-center justify-center active:opacity-70"
      >
        <View className="h-[32px] w-[32px] items-center justify-center rounded-full bg-card/90">
          <Icon
            sf={favorite ? "heart.fill" : "heart"}
            android="favorite"
            size={18}
            color={favorite ? colors.primary : colors.cardForeground}
          />
        </View>
      </Pressable>
    </View>
  );
});

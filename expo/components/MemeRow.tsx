import { useMemo } from "react";
import { FlatList, Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import type { MemeAsset } from "@/lib/memes";
import { displayFont, space } from "@/lib/theme";

import { MemeTile, tileWidth } from "./MemeTile";

type MemeRowProps = {
  title: string;
  items: MemeAsset[];
  height: number;
  favoriteIds: Set<string>;
  /** Position among the rows, for the stagger after a search. */
  index: number;
  /** Rows arrive one after another when the person has just searched. */
  stagger: boolean;
  onOpen: (asset: MemeAsset) => void;
  onToggleFavorite: (asset: MemeAsset) => void;
};

// Motion spec: each row rises 70 ms after the one above it, on a 400 ms critically damped spring.
export const ROW_STAGGER_MS = 70;

/** One side-scrolling row that snaps tile by tile. */
export function MemeRow({ title, items, height, favoriteIds, index, stagger, onOpen, onToggleFavorite }: MemeRowProps) {
  const offsets = useMemo(() => {
    let x = 0;
    return items.map((item) => {
      const start = x;
      x += tileWidth(item, height) + space.item;
      return start;
    });
  }, [items, height]);

  return (
    <Animated.View
      entering={
        stagger
          ? FadeInDown.delay(index * ROW_STAGGER_MS)
              .springify()
              .dampingRatio(1)
              .duration(400)
          : undefined
      }
      style={{ gap: space.item }}
    >
      <Text
        accessibilityRole="header"
        className="px-margin uppercase text-foreground"
        style={{ fontFamily: displayFont, fontSize: 22, lineHeight: 28, letterSpacing: 0.4 }}
      >
        {title}
      </Text>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(item) => item.id}
        showsHorizontalScrollIndicator={false}
        snapToOffsets={offsets}
        decelerationRate="fast"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.margin, gap: space.item }}
        renderItem={({ item }) => (
          <MemeTile
            asset={item}
            height={height}
            favorite={favoriteIds.has(item.id)}
            onOpen={onOpen}
            onToggleFavorite={onToggleFavorite}
          />
        )}
      />
    </Animated.View>
  );
}

import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import { useEffect, useMemo } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text as BodyText } from "@/components/ui/Text";
import { displayFont, radius, useThemeColors } from "@/lib/theme";

import { Wordmark } from "./Wordmark";

// Motion spec for the opening (transforms and opacity only; 20 tiles, 60 fps budget):
//   0 to 1500 ms   tiles fly in from every side, 45 ms apart, each on a 600 ms ease-out with a spin that settles
//   every third tile sits further back: smaller and blurred
//   1750 ms        the pile snaps outward in 260 ms behind dark frosted glass (300 ms)
//   1900 ms        the card bounces in on a 600 ms spring, damping ratio 0.62
const TILE_COUNT = 20;
const FLY_MS = 1500;
const TILE_GAP_MS = 45;
const TILE_MS = 600;
const BURST_AT = 1750;
const CARD_AT = 1900;

const WORDS = ["LOL", "WAIT", "NOPE", "BRUH", "YASS", "OMG", "מה?!", "WOW", "LMAO", "SUS", "חחח", "MOOD", "NO WAY", "OK", "YIKES", "יאללה", "FR", "HUH", "W", "RIP"];

function rand(index: number, salt: number): number {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

type Tile = {
  size: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  startTurn: number;
  endTurn: number;
  depth: number;
  far: boolean;
};

function FlyingTile({
  tile,
  index,
  uri,
  clock,
  burst,
  centerX,
  centerY,
}: {
  tile: Tile;
  index: number;
  uri: string | undefined;
  clock: SharedValue<number>;
  burst: SharedValue<number>;
  centerX: number;
  centerY: number;
}) {
  const colors = useThemeColors();
  const style = useAnimatedStyle(() => {
    const raw = (clock.value * FLY_MS - index * TILE_GAP_MS) / TILE_MS;
    const t = Math.min(1, Math.max(0, raw));
    const eased = 1 - Math.pow(1 - t, 3);
    const outX = (tile.endX + tile.size / 2 - centerX) * 0.9 * burst.value;
    const outY = (tile.endY + tile.size / 2 - centerY) * 0.9 * burst.value;
    return {
      opacity: Math.min(1, t * 4) * (1 - 0.45 * burst.value),
      transform: [
        { translateX: tile.startX + (tile.endX - tile.startX) * eased + outX },
        { translateY: tile.startY + (tile.endY - tile.startY) * eased + outY },
        { rotate: `${tile.startTurn + (tile.endTurn - tile.startTurn) * eased}deg` },
        { scale: (0.4 + 0.6 * eased) * tile.depth * (1 + 0.15 * burst.value) },
      ],
    };
  });
  const fills = [colors.primary, colors.accent, colors.card];
  const inks = [colors.primaryForeground, colors.accentForeground, colors.cardForeground];
  const tone = index % 3;
  return (
    <Animated.View
      style={[
        { position: "absolute", left: 0, top: 0, width: tile.size, height: tile.size, borderRadius: radius.card, overflow: "hidden" },
        style,
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { backgroundColor: fills[tone], alignItems: "center", justifyContent: "center" }]}>
        <Text style={{ fontFamily: displayFont, fontSize: tile.size * 0.26, lineHeight: tile.size * 0.34, color: inks[tone] }}>
          {WORDS[index % WORDS.length]}
        </Text>
      </View>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={tile.far ? 6 : 0} /> : null}
    </Animated.View>
  );
}

type ExplosionProps = {
  /** Trending pictures for the tiles; caption cards stand in until they arrive. */
  images: string[];
  /** Skips straight to the card: Fast Mode or Reduce Motion. */
  still: boolean;
  onContinue: () => void;
};

/** The opening: memes pile onto the screen, snap outward, and the welcome card bounces in. */
export function Explosion({ images, still, onContinue }: ExplosionProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const clock = useSharedValue(still ? 1 : 0);
  const burst = useSharedValue(still ? 1 : 0);
  const glass = useSharedValue(still ? 1 : 0);
  const card = useSharedValue(still ? 1 : 0);

  const tiles = useMemo<Tile[]>(() => {
    const columns = 4;
    const rows = TILE_COUNT / columns;
    const reach = Math.max(width, height);
    return Array.from({ length: TILE_COUNT }, (_, i) => {
      const size = 118 + rand(i, 1) * 56;
      const angle = rand(i, 2) * Math.PI * 2;
      const column = i % columns;
      const row = Math.floor(i / columns);
      return {
        size,
        startX: width / 2 + Math.cos(angle) * reach - size / 2,
        startY: height / 2 + Math.sin(angle) * reach - size / 2,
        endX: ((column + 0.5) * width) / columns + (rand(i, 3) - 0.5) * 40 - size / 2,
        endY: ((row + 0.5) * height) / rows + (rand(i, 4) - 0.5) * 60 - size / 2,
        startTurn: (rand(i, 5) - 0.5) * 180,
        endTurn: (rand(i, 6) - 0.5) * 30,
        depth: i % 3 === 2 ? 0.72 : 1,
        far: i % 3 === 2,
      };
    });
  }, [width, height]);

  useEffect(() => {
    if (still) return;
    clock.value = withTiming(1, { duration: FLY_MS, easing: Easing.linear });
    burst.value = withDelay(BURST_AT, withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }));
    glass.value = withDelay(BURST_AT, withTiming(1, { duration: 300 }));
    card.value = withDelay(CARD_AT, withSpring(1, { dampingRatio: 0.62, duration: 600 }));
  }, [still, clock, burst, glass, card]);

  const skip = () => {
    clock.value = withTiming(1, { duration: 200 });
    burst.value = withTiming(1, { duration: 200 });
    glass.value = withTiming(1, { duration: 200 });
    card.value = withSpring(1, { dampingRatio: 0.62, duration: 600 });
  };

  const glassStyle = useAnimatedStyle(() => ({ opacity: glass.value }));
  const skipStyle = useAnimatedStyle(() => ({ opacity: 1 - glass.value }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, card.value * 3),
    transform: [{ translateY: (1 - card.value) * 120 }, { scale: 0.86 + 0.14 * card.value }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} className="bg-background">
      <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {tiles.map((tile, i) => (
          <FlyingTile key={i} tile={tile} index={i} uri={images[i]} clock={clock} burst={burst} centerX={width / 2} centerY={height / 2} />
        ))}
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, glassStyle]} pointerEvents="none">
        <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={StyleSheet.absoluteFill} className="bg-black/60" />
      </Animated.View>
      <Animated.View style={[{ position: "absolute", right: 8, top: insets.top + 4 }, skipStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Skip intro"
          onPress={skip}
          className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-card/90 px-inset active:opacity-70"
        >
          <BodyText className="text-[15px] font-semibold text-card-foreground">Skip</BodyText>
        </Pressable>
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { paddingBottom: insets.bottom }]} className="items-center justify-center px-margin" pointerEvents="box-none">
        <Animated.View style={[{ width: "100%", maxWidth: 420 }, cardStyle]} className="items-center gap-item rounded-hero bg-card p-margin">
          <Wordmark size={48} />
          <BodyText className="text-center text-[17px] leading-[22px] text-card-foreground">
            Every meme, reaction and sticker in one search. No ads, ever.
          </BodyText>
          <Button className="mt-stack w-full min-h-[52px]" onPress={onContinue}>
            Continue as guest
          </Button>
        </Animated.View>
      </View>
    </View>
  );
}

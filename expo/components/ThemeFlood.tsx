import { useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { endFlood, type Flood, useFlood } from "@/lib/flood";
import { success } from "@/lib/haptics";
import { radius, useAppColorScheme } from "@/lib/theme";

// Motion spec for a theme change (transforms and opacity only):
//   0 ms     three rings of the new colors pour out of the tap, 110 ms apart, each on a 420 ms ease-out
//   640 ms   the screen is one solid color: the app switches to the new theme underneath, unseen
//   640 ms   the cover breaks into tiles that fly outward from the middle, spin and shrink, over 560 ms
const RING_MS = 420;
const RING_GAP_MS = 110;
const FILL_MS = RING_MS + RING_GAP_MS * 2;
const BURST_MS = 560;
const COLUMNS = 5;

function rand(index: number, salt: number): number {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function Ring({ index, color, x, y, reach, fill }: { index: number; color: string; x: number; y: number; reach: number; fill: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (fill.value * FILL_MS - index * RING_GAP_MS) / RING_MS));
    return { transform: [{ scale: 1 - Math.pow(1 - t, 3) }] };
  });
  return (
    <Animated.View
      style={[
        { position: "absolute", left: x - reach, top: y - reach, width: reach * 2, height: reach * 2, borderRadius: reach, backgroundColor: color },
        style,
      ]}
    />
  );
}

type Shard = { left: number; top: number; size: number; dx: number; dy: number; turn: number; delay: number; color: string };

function ShardView({ shard, burst }: { shard: Shard; burst: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const t = Math.min(1, Math.max(0, (burst.value - shard.delay) / (1 - shard.delay)));
    return {
      opacity: t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45,
      transform: [
        { translateX: shard.dx * t },
        { translateY: shard.dy * t },
        { rotate: `${shard.turn * t}deg` },
        { scale: 1 - 0.6 * t },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        { position: "absolute", left: shard.left, top: shard.top, width: shard.size, height: shard.size, backgroundColor: shard.color, borderRadius: radius.control },
        style,
      ]}
    />
  );
}

function FloodPlay({ flood }: { flood: Flood }) {
  const { width, height } = useWindowDimensions();
  const colors = flood.pair[useAppColorScheme()];
  const fill = useSharedValue(0);
  const burst = useSharedValue(0);
  const [bursting, setBursting] = useState(false);

  const reach = Math.hypot(Math.max(flood.x, width - flood.x), Math.max(flood.y, height - flood.y)) + 8;

  const shards = useMemo<Shard[]>(() => {
    const size = width / COLUMNS;
    const rows = Math.ceil(height / size);
    const far = Math.hypot(width, height) / 2;
    const fills = [colors.primary, colors.accent, colors.primary, colors.card];
    const out: Shard[] = [];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < COLUMNS; column++) {
        const i = row * COLUMNS + column;
        const cx = (column + 0.5) * size - width / 2;
        const cy = (row + 0.5) * size - height / 2;
        const distance = Math.hypot(cx, cy) || 1;
        const throwBy = far * (1.1 + rand(i, 1) * 0.5);
        out.push({
          left: column * size - 1,
          top: row * size - 1,
          size: size + 2,
          dx: (cx / distance) * throwBy,
          dy: (cy / distance) * throwBy,
          turn: (rand(i, 2) - 0.5) * 420,
          delay: (distance / far) * 0.3,
          color: fills[(row + column * 3) % fills.length]!,
        });
      }
    }
    return out;
  }, [width, height, colors]);

  useEffect(() => {
    fill.value = withTiming(1, { duration: FILL_MS, easing: Easing.linear });
    const covered = setTimeout(() => {
      flood.apply();
      setBursting(true);
      success();
      burst.value = withTiming(1, { duration: BURST_MS, easing: Easing.out(Easing.quad) });
    }, FILL_MS + 30);
    const done = setTimeout(() => endFlood(flood.id), FILL_MS + BURST_MS + 80);
    return () => {
      clearTimeout(covered);
      clearTimeout(done);
    };
  }, [flood, fill, burst]);

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {bursting ? (
        shards.map((shard, i) => <ShardView key={i} shard={shard} burst={burst} />)
      ) : (
        [colors.accent, colors.card, colors.primary].map((color, i) => (
          <Ring key={i} index={i} color={color} x={flood.x} y={flood.y} reach={reach} fill={fill} />
        ))
      )}
    </View>
  );
}

/** Mounted once over the whole app: plays the color flood whenever a new theme is picked. */
export function ThemeFlood() {
  const flood = useFlood();
  if (!flood) return null;
  return <FloodPlay key={flood.id} flood={flood} />;
}

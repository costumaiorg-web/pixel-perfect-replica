import { useEffect } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { impact, success } from "@/lib/haptics";
import { displayFontFor } from "@/lib/theme";
import { endZoom, useZoom, type Zoom } from "@/lib/zoom";

// Motion spec for a search (transforms and opacity only):
//   0 ms     the word leaps from the search field to the middle of the screen, over 260 ms, as the screen dims
//   260 ms   it swells until its letters run off every edge, over 380 ms, and the screen turns white behind it
//   640 ms   the screen is white: the results screen is put in place underneath, unseen
//   700 ms   the white lifts over 320 ms and the results are there
const LEAP_MS = 260;
const SWELL_MS = 380;
const COVER_MS = LEAP_MS + SWELL_MS;
const HOLD_MS = 60;
const LIFT_MS = 320;
const WORD_SIZE = 72;
const SWELL = 26;

function ZoomPlay({ zoom }: { zoom: Zoom }) {
  const { width, height } = useWindowDimensions();
  const cover = useSharedValue(0);
  const lift = useSharedValue(0);
  const leap = LEAP_MS / COVER_MS;
  const word = zoom.word.toUpperCase();
  // The size at which the whole word fits the screen's width.
  const fit = Math.min(1, (width * 0.86) / Math.max(1, word.length * WORD_SIZE * 0.52));
  const startX = zoom.x - width / 2;
  const startY = zoom.y - height / 2;

  useEffect(() => {
    impact();
    cover.value = withTiming(1, { duration: COVER_MS, easing: Easing.linear });
    const covered = setTimeout(() => {
      zoom.covered();
      success();
      lift.value = withTiming(1, { duration: LIFT_MS, easing: Easing.out(Easing.cubic) });
    }, COVER_MS + HOLD_MS);
    const done = setTimeout(() => endZoom(zoom.id), COVER_MS + HOLD_MS + LIFT_MS + 40);
    return () => {
      clearTimeout(covered);
      clearTimeout(done);
    };
  }, [zoom, cover, lift]);

  const all = useAnimatedStyle(() => ({ opacity: 1 - lift.value }));
  const dim = useAnimatedStyle(() => ({ opacity: interpolate(cover.value, [0, leap], [0, 0.72], "clamp") }));
  const white = useAnimatedStyle(() => ({ opacity: interpolate(cover.value, [leap + 0.18, 1], [0, 1], "clamp") }));
  const text = useAnimatedStyle(() => {
    const a = Math.min(1, cover.value / leap);
    const landed = 1 - Math.pow(1 - a, 3);
    const b = Math.max(0, (cover.value - leap) / (1 - leap));
    const swollen = b * b * b;
    return {
      opacity: interpolate(cover.value, [0, 0.08], [0, 1], "clamp"),
      transform: [
        { translateX: startX * (1 - landed) },
        { translateY: startY * (1 - landed) },
        { scale: (0.2 + (fit - 0.2) * landed) * (1 + swollen * SWELL) },
      ],
    };
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { overflow: "hidden" }, all]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#000000" }, dim]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: "#ffffff" }, white]} />
      <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
        <Animated.View style={[{ width: 4000, alignItems: "center" }, text]}>
          <Text
            numberOfLines={1}
            style={{ fontFamily: displayFontFor(word), fontSize: WORD_SIZE, lineHeight: WORD_SIZE * 1.25, color: "#ffffff" }}
          >
            {word}
          </Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

/** Mounted once over the whole app: plays the word zoom and whiteout whenever a search starts. */
export function SearchZoom() {
  const zoom = useZoom();
  if (!zoom) return null;
  return <ZoomPlay key={zoom.id} zoom={zoom} />;
}

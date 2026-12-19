import { useCallback } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { displayFont } from "@/lib/theme";

// Motion spec for the CINEMA search (all transforms and opacity, so it holds 60 fps):
//   0 ms    micro-shake of the results, 5 steps of 40 ms, 7 pt at most
//   0 ms    the house lights drop: black to 82% over 180 ms
//   140 ms  flash: white to 85% in 50 ms, gone in 240 ms
//   140 ms  the query slams in from 3.2x on a 420 ms spring that lands a little past (damping ratio 0.72)
//   900 ms  earliest the results may take over, however fast the search answered
//   exit    the query and the dark leave in 160 to 240 ms, quieter than they came
export const CINEMA_HOLD_MS = 900;
const SLAM_DELAY = 140;

export type CinemaValues = {
  dim: SharedValue<number>;
  flash: SharedValue<number>;
  slam: SharedValue<number>;
  scale: SharedValue<number>;
};

export function useCinema() {
  const shake = useSharedValue(0);
  const dim = useSharedValue(0);
  const flash = useSharedValue(0);
  const slam = useSharedValue(0);
  const scale = useSharedValue(3.2);

  const play = useCallback(() => {
    const step = { duration: 40, easing: Easing.linear };
    shake.value = withSequence(
      withTiming(-7, step),
      withTiming(7, step),
      withTiming(-5, step),
      withTiming(4, step),
      withTiming(0, step),
    );
    dim.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) });
    flash.value = withDelay(
      SLAM_DELAY,
      withSequence(withTiming(0.85, { duration: 50 }), withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) })),
    );
    scale.value = 3.2;
    scale.value = withDelay(SLAM_DELAY, withSpring(1, { dampingRatio: 0.72, duration: 420 }));
    slam.value = withDelay(SLAM_DELAY, withTiming(1, { duration: 80 }));
  }, [shake, dim, flash, slam, scale]);

  const finish = useCallback(() => {
    slam.value = withTiming(0, { duration: 160, easing: Easing.out(Easing.cubic) });
    dim.value = withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) });
  }, [slam, dim]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  return { play, finish, shakeStyle, values: { dim, flash, slam, scale } };
}

/** The dark, the flash and the query slamming onto the screen. It never takes touches. */
export function CinemaOverlay({ values, query }: { values: CinemaValues; query: string }) {
  const dimStyle = useAnimatedStyle(() => ({ opacity: values.dim.value * 0.82 }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: values.flash.value }));
  const slamStyle = useAnimatedStyle(() => ({
    opacity: values.slam.value,
    transform: [{ scale: values.scale.value }],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, dimStyle]} className="bg-black" />
      <Animated.View style={[StyleSheet.absoluteFill, flashStyle]} className="bg-white" />
      <View style={StyleSheet.absoluteFill} className="items-center justify-center px-margin">
        <Animated.View style={slamStyle}>
          <Text
            numberOfLines={2}
            adjustsFontSizeToFit
            className="text-center uppercase text-white"
            style={{ fontFamily: displayFont, fontSize: 64, lineHeight: 76 }}
          >
            {query}
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}

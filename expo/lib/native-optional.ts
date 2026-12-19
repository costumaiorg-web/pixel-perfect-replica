import { requireOptionalNativeModule } from "expo";
import type * as ClipboardModule from "expo-clipboard";
import type * as MediaLibraryModule from "expo-media-library/legacy";
import type * as SharingModule from "expo-sharing";
import { Platform } from "react-native";

// These parts were added after the first install of the app, so an older install may not have them yet.
// Each is null there, and the screen that needs it says the action is unavailable.
export const Clipboard: typeof ClipboardModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoClipboard") ? require("expo-clipboard") : null;

export const MediaLibrary: typeof MediaLibraryModule | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoMediaLibrary")
    ? require("expo-media-library/legacy")
    : null;

export const Sharing: typeof SharingModule | null =
  Platform.OS !== "web" && requireOptionalNativeModule("ExpoSharing") ? require("expo-sharing") : null;

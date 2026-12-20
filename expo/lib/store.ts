import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import type { MemeAsset } from "./memes";
import { setActiveTheme, themeFor, type ThemeSeed } from "./theme";

export type Appearance = "system" | "light" | "dark";
export type ExportFormat = "webp" | "png";

export type Settings = {
  /** A named theme ("cinema"), a ready-made set ("set-ocean") or "custom" for the person's own colors. */
  themeId: string;
  custom: ThemeSeed;
  appearance: Appearance;
  /** Skips the search intro so repeat searches stay quick. */
  fastMode: boolean;
  onboarded: boolean;
  exportFormat: ExportFormat;
  outline: boolean;
  outlineWidth: number;
};

export type Sticker = { id: string; uri: string; title: string; createdAt: number };
export type Pack = { id: string; name: string; stickers: Sticker[] };

type State = {
  ready: boolean;
  settings: Settings;
  history: string[];
  favorites: MemeAsset[];
  packs: Pack[];
};

const STORAGE_KEY = "memenova.v1";
const HISTORY_MAX = 30;

let state: State = {
  ready: false,
  settings: {
    themeId: "cinema",
    custom: { primary: "#ff3d9a", accent: "#3de8ff", ground: "#6c5ce7" },
    appearance: "dark",
    fastMode: false,
    onboarded: false,
    exportFormat: "webp",
    outline: true,
    outlineWidth: 8,
  },
  history: [],
  favorites: [],
  packs: [],
};

const listeners = new Set<() => void>();

function emit() {
  for (const notify of listeners) notify();
}

function commit(next: State) {
  state = next;
  emit();
  if (!next.ready) return;
  const { ready: _ready, ...saved } = next;
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(() => {});
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

AsyncStorage.getItem(STORAGE_KEY)
  .then((raw) => {
    const saved = raw ? (JSON.parse(raw) as Partial<State>) : {};
    const settings = { ...state.settings, ...saved.settings };
    setActiveTheme(themeFor(settings.themeId, settings.custom));
    state = {
      ready: true,
      settings,
      history: saved.history ?? [],
      favorites: saved.favorites ?? [],
      packs: saved.packs ?? [],
    };
    emit();
  })
  .catch(() => {
    state = { ...state, ready: true };
    emit();
  });

export function useStore<T>(select: (state: State) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => select(state),
    () => select(state),
  );
}

export function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function updateSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch };
  if (patch.themeId || patch.custom) setActiveTheme(themeFor(settings.themeId, settings.custom));
  commit({ ...state, settings });
}

export function addHistory(query: string) {
  const clean = query.trim();
  if (!clean) return;
  const rest = state.history.filter((entry) => entry.toLowerCase() !== clean.toLowerCase());
  commit({ ...state, history: [clean, ...rest].slice(0, HISTORY_MAX) });
}

export function setHistory(history: string[]) {
  commit({ ...state, history });
}

export function getHistory(): string[] {
  return state.history;
}

export function toggleFavorite(asset: MemeAsset): boolean {
  const exists = state.favorites.some((item) => item.id === asset.id);
  commit({
    ...state,
    favorites: exists ? state.favorites.filter((item) => item.id !== asset.id) : [asset, ...state.favorites],
  });
  return !exists;
}

export function createPack(name?: string): Pack {
  const pack: Pack = { id: newId(), name: name ?? `Pack ${state.packs.length + 1}`, stickers: [] };
  commit({ ...state, packs: [...state.packs, pack] });
  return pack;
}

/** The pack new stickers land in when none was picked. */
export function defaultPack(): Pack {
  return state.packs[0] ?? createPack("My stickers");
}

function patchPack(id: string, change: (pack: Pack) => Pack) {
  commit({ ...state, packs: state.packs.map((pack) => (pack.id === id ? change(pack) : pack)) });
}

export function renamePack(id: string, name: string) {
  patchPack(id, (pack) => ({ ...pack, name }));
}

export function deletePack(id: string) {
  commit({ ...state, packs: state.packs.filter((pack) => pack.id !== id) });
}

export function restorePack(pack: Pack, index: number) {
  const packs = [...state.packs];
  packs.splice(Math.min(index, packs.length), 0, pack);
  commit({ ...state, packs });
}

export function addSticker(packId: string, sticker: Sticker) {
  patchPack(packId, (pack) => ({ ...pack, stickers: [...pack.stickers, sticker] }));
}

export function removeSticker(packId: string, stickerId: string) {
  patchPack(packId, (pack) => ({ ...pack, stickers: pack.stickers.filter((item) => item.id !== stickerId) }));
}

export function insertSticker(packId: string, sticker: Sticker, index: number) {
  patchPack(packId, (pack) => {
    const stickers = [...pack.stickers];
    stickers.splice(Math.min(index, stickers.length), 0, sticker);
    return { ...pack, stickers };
  });
}

export function moveSticker(packId: string, from: number, to: number) {
  patchPack(packId, (pack) => {
    if (to < 0 || to >= pack.stickers.length) return pack;
    const stickers = [...pack.stickers];
    const [moved] = stickers.splice(from, 1);
    if (!moved) return pack;
    stickers.splice(to, 0, moved);
    return { ...pack, stickers };
  });
}

// The picture the preview sheet, the report form and the sticker editor are working on.
let currentAsset: MemeAsset | null = null;
const assetListeners = new Set<() => void>();

export function setCurrentAsset(asset: MemeAsset | null) {
  currentAsset = asset;
  for (const notify of assetListeners) notify();
}

export function useCurrentAsset(): MemeAsset | null {
  return useSyncExternalStore(
    (notify) => {
      assetListeners.add(notify);
      return () => {
        assetListeners.delete(notify);
      };
    },
    () => currentAsset,
    () => currentAsset,
  );
}

// A search another screen asked the search screen to run (history, an empty library).
let pendingSearch: string | null = null;
const searchListeners = new Set<() => void>();

export function requestSearch(query: string) {
  pendingSearch = query;
  for (const notify of searchListeners) notify();
}

export function takePendingSearch(): string | null {
  const query = pendingSearch;
  pendingSearch = null;
  return query;
}

export function usePendingSearch(): string | null {
  return useSyncExternalStore(
    (notify) => {
      searchListeners.add(notify);
      return () => {
        searchListeners.delete(notify);
      };
    },
    () => pendingSearch,
    () => pendingSearch,
  );
}

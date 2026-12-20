import { useSyncExternalStore } from "react";

import type { ThemePair } from "./palette";

/** A theme change in flight: the new colors pour out from where the person tapped, then burst away. */
export type Flood = { id: number; pair: ThemePair; x: number; y: number; apply: () => void };

let current: Flood | null = null;
let count = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const notify of listeners) notify();
}

/** `apply` runs at the moment the screen is fully covered, so the app changes colors unseen. */
export function startFlood(pair: ThemePair, x: number, y: number, apply: () => void) {
  current = { id: ++count, pair, x, y, apply };
  emit();
}

export function endFlood(id: number) {
  if (current?.id !== id) return;
  current = null;
  emit();
}

export function useFlood(): Flood | null {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => {
        listeners.delete(notify);
      };
    },
    () => current,
    () => current,
  );
}

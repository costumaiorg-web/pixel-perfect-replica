import { useSyncExternalStore } from "react";

/** A search in flight: the word leaps out of the search field, fills the screen and whites it out. */
export type Zoom = { id: number; word: string; x: number; y: number; covered: () => void };

let current: Zoom | null = null;
let count = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const notify of listeners) notify();
}

/** `covered` runs once the screen is fully white, so the results screen arrives unseen. */
export function startZoom(word: string, x: number, y: number, covered: () => void) {
  current = { id: ++count, word, x, y, covered };
  emit();
}

export function endZoom(id: number) {
  if (current?.id !== id) return;
  current = null;
  emit();
}

export function useZoom(): Zoom | null {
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

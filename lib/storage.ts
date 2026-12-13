"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
/** Zapas na wypadek zablokowanego localStorage (tryb prywatny, brak miejsca). */
const memory = new Map<string, string>();

function read(key: string): string | null {
  if (memory.has(key)) return memory.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    removeEventListener("storage", listener);
  };
}

function parse<T>(raw: string | null, fallback: T): T {
  if (raw === null) return fallback;
  try {
    return (JSON.parse(raw) as T) ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Stan trzymany w localStorage. `fallback` musi być stałą spoza komponentu,
 * żeby wartość nie zmieniała tożsamości przy każdym renderze.
 */
export function useStored<T>(key: string, fallback: T) {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = useMemo(() => parse(raw, fallback), [raw, fallback]);
  const update = useCallback(
    (next: T | ((current: T) => T)) => {
      const current = parse(read(key), fallback);
      write(key, JSON.stringify(typeof next === "function" ? (next as (c: T) => T)(current) : next));
    },
    [key, fallback],
  );
  return [value, update] as const;
}

const noop = () => () => {};
/** False na serwerze i podczas hydratacji, potem true. */
export const useIsClient = () => useSyncExternalStore(noop, () => true, () => false);

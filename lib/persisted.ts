"use client";

import { useSyncExternalStore } from "react";

/**
 * Pequeño store persistido en localStorage, compatible con useSyncExternalStore.
 * Se sincroniza entre pestañas mediante el evento `storage`.
 */
export function createPersistedStore<T>(key: string, fallback: T, parse: (raw: unknown) => T) {
  let cache: T | null = null;
  const listeners = new Set<() => void>();

  function get(): T {
    if (cache !== null) return cache;
    try {
      const raw = window.localStorage.getItem(key);
      cache = raw ? parse(JSON.parse(raw)) : fallback;
    } catch {
      cache = fallback;
    }
    return cache;
  }

  function set(updater: (prev: T) => T): T {
    const next = updater(get());
    cache = next;
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Almacenamiento lleno o bloqueado: el estado sigue vivo en memoria
    }
    listeners.forEach((l) => l());
    return next;
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) {
        cache = null;
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  const serverSnapshot = () => null;

  /** null durante el render en servidor y antes de hidratar */
  function useValue(): T | null {
    return useSyncExternalStore<T | null>(subscribe, get, serverSnapshot);
  }

  return { get, set, subscribe, useValue };
}

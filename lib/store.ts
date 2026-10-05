"use client";

import { useCallback, useEffect, useState } from "react";

export type Mode = "mock" | "live";

export type LiveSettings = { token: string; agreementId: string };

/** localStorage-backed state. Falls back to the default if storage is unavailable. */
export function useStored<T>(key: string, fallback: T): [T, (v: T) => void, boolean] {
  const [value, setValue] = useState<T>(fallback);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, [key]);

  const set = useCallback(
    (v: T) => {
      setValue(v);
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {}
    },
    [key],
  );

  return [value, set, ready];
}

export const useMode = () => useStored<Mode>("pop.mode", "mock");
export const useLiveSettings = () => useStored<LiveSettings>("pop.live", { token: "", agreementId: "" });

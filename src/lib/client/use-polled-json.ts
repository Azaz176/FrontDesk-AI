"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Fetches JSON for the current business/sandbox and keeps it fresh while the tab is visible. */
export function usePolledJson<T>(url: string | null, intervalMs: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const urlRef = useRef(url);

  const refresh = useCallback(async () => {
    const target = urlRef.current;
    if (!target) return;
    try {
      const res = await fetch(target, { cache: "no-store" });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `HTTP ${res.status}`);
      const json = (await res.json()) as T;
      if (urlRef.current === target) {
        setData(json);
        setError(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    }
  }, []);

  useEffect(() => {
    urlRef.current = url;
    if (!url) return;
    void refresh();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, intervalMs);
    return () => clearInterval(id);
  }, [url, intervalMs, refresh]);

  return { data, error, refresh, setData };
}

"use client";

import { useSyncExternalStore } from "react";

const KEY = "frontdesk-sandbox-id";

function read(): string {
  let id = window.localStorage.getItem(KEY);
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    id = crypto.randomUUID();
    window.localStorage.setItem(KEY, id);
  }
  return id;
}

let cached: string | null = null;
const subscribe = () => () => {};

/** A private sandbox per browser, so each visitor's demo bookings stay their own. */
export function useSandboxId(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => (cached ??= read()),
    () => null,
  );
}

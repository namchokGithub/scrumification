"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

/**
 * Counts shop actions in flight on this page, so every buy/use button stays disabled until
 * they finish (B-m10: a click during an unfinished purchase was once lost in CI).
 */
const ShopBusy = createContext<{ busy: boolean; track: (delta: 1 | -1) => void }>({
  busy: false,
  track: () => {},
});

export function ShopBusyProvider({ children }: { children: React.ReactNode }) {
  const [count, setCount] = useState(0);
  const track = useCallback((delta: 1 | -1) => setCount((n) => Math.max(0, n + delta)), []);
  return <ShopBusy.Provider value={{ busy: count > 0, track }}>{children}</ShopBusy.Provider>;
}

/** Reports `pending` to the page and returns whether any shop action is in flight. */
export function useShopBusy(pending: boolean): boolean {
  const { busy, track } = useContext(ShopBusy);
  useEffect(() => {
    if (!pending) return;
    track(1);
    return () => track(-1);
  }, [pending, track]);
  return busy;
}

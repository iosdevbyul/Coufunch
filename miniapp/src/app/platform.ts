import {
  graniteEvent,
  NavigationBar,
  SafeArea,
  Screen,
} from "@apps-in-toss/web-framework";
import { useEffect, useRef } from "react";

export function usePlatform(back: () => void, canGoBack: boolean) {
  const handler = useRef(back);
  useEffect(() => {
    handler.current = back;
  }, [back]);
  useEffect(() => {
    const update = (insets: ReturnType<typeof SafeArea.get>) => {
      for (const side of ["top", "bottom", "left", "right"] as const)
        document.documentElement.style.setProperty(
          "--inset-" + side,
          Math.max(0, insets[side] ?? 0) + "px",
        );
    };
    const release: Array<() => void> = [];
    try {
      release.push(
        graniteEvent.addEventListener("backEvent", {
          onEvent: () => handler.current(),
        }),
      );
      update(SafeArea.get());
      release.push(SafeArea.subscribe({ onEvent: update }));
    } catch {
      /* Plain browsers have no native bridge. CSS supplies fallback insets. */
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        handler.current();
      }
    }
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      release.forEach((fn) => fn());
    };
  }, []);
  useEffect(() => {
    NavigationBar.setOptions({
      withBackButton: canGoBack,
      withTitle: true,
    }).catch(() => {});
  }, [canGoBack]);
}
export function closeMiniapp() {
  return Screen.close();
}

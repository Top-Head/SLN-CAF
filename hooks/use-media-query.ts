"use client";

import { useSyncExternalStore } from "react";

/**
 * `true` quando a media query corresponde (ex.: "(max-width: 639px)").
 * No servidor e na primeira pintura devolve `false` (desktop primeiro).
 */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

import { useSyncExternalStore } from "react";

/** True while the window is narrower than `width`, e.g. snapped to half the screen. */
export default function useNarrow(width = 1100) {
  const query = `(max-width: ${width - 1}px)`;
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches
  );
}

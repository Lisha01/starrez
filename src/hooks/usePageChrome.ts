import { useEffect } from "react";
import { useChrome } from "@/store/useChrome";

/**
 * Each screen calls this to feed its title (and optional subtitle / back route)
 * to the global top app bar. The bar owns the <h1> and moves focus to it on
 * change, so route changes still land a screen-reader user on the new title.
 */
export function usePageChrome(
  title: string,
  opts?: { subtitle?: string; back?: string | null; onTitlePress?: (() => void) | null },
): void {
  const setChrome = useChrome((s) => s.setChrome);
  const subtitle = opts?.subtitle;
  const back = opts?.back ?? null;
  const onTitlePress = opts?.onTitlePress ?? null;

  useEffect(() => {
    setChrome({ title, subtitle, back, onTitlePress });
  }, [title, subtitle, back, onTitlePress, setChrome]);
}

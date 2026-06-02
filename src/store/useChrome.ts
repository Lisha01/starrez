import { create } from "zustand";

interface Chrome {
  title: string;
  subtitle?: string;
  /** Route for the top app bar's back arrow; null on top-level destinations. */
  back: string | null;
  /** When set, the title becomes a dropdown trigger (e.g. switch building). */
  onTitlePress?: (() => void) | null;
}

interface ChromeState extends Chrome {
  setChrome: (chrome: Chrome) => void;
}

/** Holds what the global top app bar should show for the current screen. */
export const useChrome = create<ChromeState>((set) => ({
  title: "",
  subtitle: undefined,
  back: null,
  setChrome: (chrome) => set(chrome),
}));

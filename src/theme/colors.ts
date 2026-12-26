import { useColorScheme } from "react-native";

/** Midnight colours for places className can't reach (icons, tab bar, gradients). Keep in sync with src/global.css. */
export const palette = {
  light: {
    bg: "#f3f4fa",
    fg: "#0d1230",
    card: "#ffffff",
    muted: "#6a7093",
    soft: "#eef0f6",
    border: "#e4e6f0",
    input: "#d6d9e8",
    primary: "#5046e5",
    primary2: "#7c6bff",
    accent: "#eeeeff",
    accentFg: "#4338ca",
    tabActive: "#5046e5",
    good: "#0e8a5f",
    warn: "#b45309",
    bad: "#d02750",
    info: "#2563eb",
    hero: ["#4b3fd6", "#1d1b5e", "#0d1230"] as [string, string, string],
  },
  dark: {
    bg: "#0a0e27",
    fg: "#e8eafb",
    card: "#121735",
    muted: "#8a90b8",
    soft: "#1c2347",
    border: "#232b55",
    input: "#313a6e",
    primary: "#6d63ff",
    primary2: "#8b83ff",
    accent: "#252454",
    accentFg: "#afa9ff",
    tabActive: "#afa9ff",
    good: "#34d399",
    warn: "#fbbf24",
    bad: "#fb7185",
    info: "#7aa7ff",
    hero: ["#5b4ff0", "#221d6e", "#0f1438"] as [string, string, string],
  },
};

export type Palette = (typeof palette)["light"];

export function usePalette(): Palette {
  return useColorScheme() === "dark" ? palette.dark : palette.light;
}

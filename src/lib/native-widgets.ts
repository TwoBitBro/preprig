import { Capacitor, registerPlugin } from "@capacitor/core";

export type WidgetThemePreset = "auto" | "dark_glass" | "light_glass" | "cyber_neon" | "sunset_gold";

export const WIDGET_THEME_PRESETS: { id: WidgetThemePreset; label: string; bg: string; border: string; accent: string; text: string; muted: string }[] = [
  { id: "auto", label: "Match App Theme", bg: "", border: "", accent: "", text: "", muted: "" },
  { id: "dark_glass", label: "Frosted Dark Glass", bg: "#CC121426", border: "#66FFFFFF", accent: "#A78BFA", text: "#F8FAFC", muted: "#CBD5E1" },
  { id: "light_glass", label: "Liquid Light Glass", bg: "#CCFFFFFF", border: "#99FFFFFF", accent: "#6366F1", text: "#0F172A", muted: "#475569" },
  { id: "cyber_neon", label: "Cyber Neon", bg: "#D90A1020", border: "#9938BDF8", accent: "#38BDF8", text: "#F0F9FF", muted: "#7DD3FC" },
  { id: "sunset_gold", label: "Sunset Amber", bg: "#D91C1220", border: "#80FBBF24", accent: "#FBBF24", text: "#FFFBEB", muted: "#FCD34D" },
];

type NativeWidgetsBridge = {
  updateWidgetState(payload: {
    bgHex: string;
    borderHex: string;
    accentHex: string;
    textHex: string;
    mutedHex: string;
    focusMinutes: number;
    tasksOpen: number;
    streakDays: number;
  }): Promise<{ ok: boolean }>;
};

const NativeWidgets = registerPlugin<NativeWidgetsBridge>("NativeWidgets");
const PRESET_KEY = "student-os-widget-theme-preset";

export function getSavedWidgetPreset(): WidgetThemePreset {
  if (typeof window === "undefined") return "auto";
  const val = window.localStorage.getItem(PRESET_KEY) as WidgetThemePreset | null;
  return val && WIDGET_THEME_PRESETS.some((p) => p.id === val) ? val : "auto";
}

export function saveWidgetPreset(preset: WidgetThemePreset): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PRESET_KEY, preset);
  } catch {
    // Ignore storage errors.
  }
}

export async function syncAndroidWidgets({
  focusMinutes,
  tasksOpen,
  streakDays,
  presetOverride,
}: {
  focusMinutes: number;
  tasksOpen: number;
  streakDays: number;
  presetOverride?: WidgetThemePreset;
}): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
  try {
    const presetId = presetOverride ?? getSavedWidgetPreset();
    const preset = WIDGET_THEME_PRESETS.find((p) => p.id === presetId);
    const css = getComputedStyle(document.documentElement);

    const normalize = (val: string, fallback: string) => {
      const clean = val.trim();
      return /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(clean) ? clean : fallback;
    };

    const payload =
      preset && preset.id !== "auto"
        ? {
            bgHex: preset.bg,
            borderHex: preset.border,
            accentHex: preset.accent,
            textHex: preset.text,
            mutedHex: preset.muted,
            focusMinutes: Math.max(0, Math.round(focusMinutes)),
            tasksOpen: Math.max(0, Math.round(tasksOpen)),
            streakDays: Math.max(0, Math.round(streakDays)),
          }
        : {
            bgHex: normalize(css.getPropertyValue("--panel"), "#12102A"),
            borderHex: normalize(css.getPropertyValue("--line"), "#4D7C5CFF"),
            accentHex: normalize(css.getPropertyValue("--accent"), "#7C5CFF"),
            textHex: normalize(css.getPropertyValue("--text"), "#F8FAFC"),
            mutedHex: normalize(css.getPropertyValue("--muted"), "#B8B2D8"),
            focusMinutes: Math.max(0, Math.round(focusMinutes)),
            tasksOpen: Math.max(0, Math.round(tasksOpen)),
            streakDays: Math.max(0, Math.round(streakDays)),
          };

    await NativeWidgets.updateWidgetState(payload);
  } catch {
    // Fail silently on older APKs without NativeWidgets plugin.
  }
}

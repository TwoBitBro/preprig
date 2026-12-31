import { Capacitor, registerPlugin } from "@capacitor/core";

export type AppIconOption = {
  id: string;
  label: string;
  group: "Core" | "Special Editions";
  previewSrc: string;
  accent: string;
};

export const APP_ICON_OPTIONS: AppIconOption[] = [
  { id: "default_dark", label: "Original (Default)", group: "Core", previewSrc: "/icons/app-icon-default_dark.png", accent: "#7c5cff" },
  { id: "default_light", label: "Light Default", group: "Core", previewSrc: "/icons/app-icon-default_light.png", accent: "#5b4bdb" },
  { id: "neutral_slate", label: "Slate Gray", group: "Core", previewSrc: "/icons/app-icon-neutral_slate.png", accent: "#94a3b8" },
  { id: "sunset", label: "Sunset", group: "Core", previewSrc: "/icons/app-icon-sunset.png", accent: "#f2a65a" },
  { id: "warm_studio", label: "Warm Studio", group: "Core", previewSrc: "/icons/app-icon-warm_studio.png", accent: "#ea580c" },
  { id: "minecraft", label: "Overworld", group: "Special Editions", previewSrc: "/icons/app-icon-minecraft.png", accent: "#5ec94f" },
  { id: "minecraft_nether", label: "Nether", group: "Special Editions", previewSrc: "/icons/app-icon-minecraft_nether.png", accent: "#f97316" },
  { id: "minecraft_end", label: "The End", group: "Special Editions", previewSrc: "/icons/app-icon-minecraft_end.png", accent: "#c084fc" },
  { id: "bts_army", label: "BTS ARMY", group: "Special Editions", previewSrc: "/icons/app-icon-bts_army.png", accent: "#c5a5ff" },
  { id: "naruto", label: "Naruto", group: "Special Editions", previewSrc: "/icons/app-icon-naruto.png", accent: "#f97316" },
  { id: "one_piece", label: "One Piece", group: "Special Editions", previewSrc: "/icons/app-icon-one_piece.png", accent: "#e11d48" },
  { id: "cyberpunk", label: "Cyberpunk", group: "Special Editions", previewSrc: "/icons/app-icon-cyberpunk.png", accent: "#fcee0a" },
  { id: "bleach", label: "Bleach", group: "Special Editions", previewSrc: "/icons/app-icon-bleach.png", accent: "#38bdf8" },
  { id: "aot", label: "Attack on Titan", group: "Special Editions", previewSrc: "/icons/app-icon-aot.png", accent: "#8c583a" },
  { id: "tanjiro", label: "Tanjiro", group: "Special Editions", previewSrc: "/icons/app-icon-tanjiro.png", accent: "#1b8a75" },
  { id: "spiderverse", label: "Spider-Verse", group: "Special Editions", previewSrc: "/icons/app-icon-spiderverse.png", accent: "#ef233c" },
  { id: "gotham_noir", label: "Gotham Noir", group: "Special Editions", previewSrc: "/icons/app-icon-gotham_noir.png", accent: "#f5c518" },
];

export type NativeAppVersion = {
  versionName: string;
  versionCode: number;
};

type NativeAppIconBridge = {
  getAppVersion(): Promise<NativeAppVersion>;
  getAppIcon(): Promise<{ iconId: string }>;
  setAppIcon(options: { iconId: string }): Promise<{ iconId: string; updated: boolean }>;
};

const NativeAppIcon = registerPlugin<NativeAppIconBridge>("NativeAppIcon");

export function isAppIconSwitcherAvailable(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android";
}

export async function getNativeAppVersion(): Promise<NativeAppVersion | null> {
  if (!isAppIconSwitcherAvailable()) return null;
  try {
    const res = await NativeAppIcon.getAppVersion();
    const versionName = String(res?.versionName || "").trim();
    const versionCode = Number(res?.versionCode || 0);
    if (!versionName || !Number.isFinite(versionCode) || versionCode <= 0) return null;
    return { versionName, versionCode };
  } catch {
    return null;
  }
}

export async function getActiveAppIcon(): Promise<string> {
  if (!isAppIconSwitcherAvailable()) return "default_dark";
  try {
    const res = await NativeAppIcon.getAppIcon();
    return res?.iconId || "default_dark";
  } catch {
    return "default_dark";
  }
}

export async function switchAppIcon(iconId: string): Promise<boolean> {
  if (!isAppIconSwitcherAvailable()) return false;
  try {
    const res = await NativeAppIcon.setAppIcon({ iconId });
    return Boolean(res?.updated);
  } catch {
    return false;
  }
}

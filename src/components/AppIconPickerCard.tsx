"use client";

import { useEffect, useState } from "react";
import {
  APP_ICON_OPTIONS,
  getActiveAppIcon,
  isAppIconSwitcherAvailable,
  switchAppIcon,
} from "@/lib/native-app-icon";

export function matchIconForTheme(themeId?: string): string {
  if (!themeId) return "default_dark";
  if (themeId === "sunset") return "sunset";
  if (themeId === "edukids") return "warm_studio";
  if (themeId === "minecraft") return "minecraft";
  if (themeId === "minecraft-nether") return "minecraft_nether";
  if (themeId === "minecraft-end") return "minecraft_end";
  if (themeId.startsWith("army")) return "bts_army";
  if (themeId === "naruto") return "naruto";
  if (themeId === "one-piece") return "one_piece";
  if (themeId === "cyberpunk") return "cyberpunk";
  if (themeId === "bleach") return "bleach";
  if (themeId === "aot") return "aot";
  if (themeId === "demon-slayer-tanjiro") return "tanjiro";
  if (themeId === "spiderverse") return "spiderverse";
  if (themeId === "gotham-noir") return "gotham_noir";
  if (["warm-greige", "steel-grey", "sage-grey", "mauve-grey", "concrete-grey", "oatmeal-luxury"].includes(themeId)) {
    return "neutral_slate";
  }
  if (["sage-glass", "sakura", "lavender", "sunshine", "ocean", "mint", "peach", "rosegold", "light", "pilrig-terracotta", "tromso-electric"].includes(themeId)) {
    return "default_light";
  }
  return "default_dark";
}

export function AppIconSettingsRow({
  activeIconId,
  onOpen,
}: {
  activeIconId: string;
  onOpen: () => void;
}) {
  const current = APP_ICON_OPTIONS.find((o) => o.id === activeIconId) || APP_ICON_OPTIONS[0];
  return (
    <button
      type="button"
      onClick={onOpen}
      style={{
        marginTop: 14,
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        padding: "11px 14px",
        borderRadius: 14,
        border: "1px solid var(--line)",
        background: "var(--panel-2, var(--panel))",
        color: "var(--text)",
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center", gap: 12, minWidth: 0 }}>
        <img
          src={current.previewSrc}
          alt={`${current.label} current app icon`}
          width={38}
          height={38}
          style={{ width: 38, height: 38, borderRadius: 10, objectFit: "cover", flexShrink: 0 }}
        />
        <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <b style={{ fontSize: 13.5, fontWeight: 700 }}>App Icon</b>
          <small style={{ fontSize: 11.5, color: "var(--muted)" }}>{current.label} · tap to change</small>
        </span>
      </span>
      <span style={{ fontSize: 13, fontWeight: 650, color: "var(--accent)", flexShrink: 0 }}>
        Change →
      </span>
    </button>
  );
}

export default function AppIconPickerCard({
  activeThemeId,
  activeIconId,
  onIconChange,
  onClose,
}: {
  activeThemeId?: string;
  activeIconId?: string;
  onIconChange?: (iconId: string) => void;
  onClose?: () => void;
}) {
  const [available, setAvailable] = useState(false);
  const [localId, setLocalId] = useState(activeIconId || "default_dark");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (activeIconId) setLocalId(activeIconId);
  }, [activeIconId]);

  useEffect(() => {
    const isAndroid = isAppIconSwitcherAvailable();
    setAvailable(isAndroid);
    if (!isAndroid) return;
    void getActiveAppIcon().then((id) => {
      setLocalId(id);
      onIconChange?.(id);
    });
  }, [onIconChange]);

  const handlePick = async (iconId: string, label: string) => {
    if (!available) {
      setLocalId(iconId);
      onIconChange?.(iconId);
      setNote(`Selected ${label} (applies on home screen inside the Android APK).`);
      return;
    }
    if (iconId === localId || busyId) return;
    setBusyId(iconId);
    setNote("");
    const ok = await switchAppIcon(iconId);
    setBusyId(null);
    if (ok) {
      setLocalId(iconId);
      onIconChange?.(iconId);
      setNote(`Icon switched to ${label}. Your home screen updates in ~1 second.`);
    } else {
      setNote("Could not switch app icon on this device.");
    }
  };

  const handleMatchTheme = async () => {
    const targetId = matchIconForTheme(activeThemeId);
    const opt = APP_ICON_OPTIONS.find((o) => o.id === targetId);
    if (!opt) return;
    await handlePick(opt.id, opt.label);
  };

  return (
    <div
      className="app-update-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="App Icon Changer"
      onClick={onClose}
    >
      <div
        className="surface"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "min(620px, calc(100vw - 24px))",
          maxHeight: "82vh",
          overflowY: "auto",
          borderRadius: 22,
          padding: 20,
          border: "1px solid var(--line)",
          background: "var(--panel)",
        }}
      >
        <div className="section-head" style={{ gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {onClose && (
              <button type="button" className="subtle-button" onClick={onClose} style={{ minHeight: 32, padding: "0 11px", borderRadius: 999 }}>
                ← Back
              </button>
            )}
            <div>
              <div className="section-kicker">LAUNCHER ICON</div>
              <h3 style={{ margin: 0 }}>Choose App Icon</h3>
            </div>
          </div>
          <button
            type="button"
            className="primary-btn"
            onClick={() => void handleMatchTheme()}
            disabled={busyId !== null}
            style={{ fontSize: 12, minHeight: 32, padding: "0 13px", borderRadius: 999 }}
          >
            Match active theme
          </button>
        </div>

        {(["Core", "Special Editions"] as const).map((group) => (
          <div key={group} style={{ marginTop: 14 }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--quiet)", marginBottom: 8 }}>
              {group}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))",
                gap: 10,
              }}
            >
              {APP_ICON_OPTIONS.filter((opt) => opt.group === group).map((opt) => {
                const selected = opt.id === localId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void handlePick(opt.id, opt.label)}
                    disabled={busyId !== null}
                    aria-pressed={selected}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 6,
                      padding: "9px 6px",
                      borderRadius: 14,
                      border: selected ? `2px solid ${opt.accent}` : "1px solid var(--line)",
                      background: selected
                        ? `color-mix(in srgb, ${opt.accent} 14%, var(--panel))`
                        : "var(--panel-2, var(--panel))",
                      cursor: busyId ? "wait" : "pointer",
                    }}
                  >
                    <img
                      src={opt.previewSrc}
                      alt={`${opt.label} app icon`}
                      width={56}
                      height={56}
                      style={{ width: 56, height: 56, borderRadius: 14, objectFit: "cover", display: "block" }}
                    />
                    <span style={{ fontSize: 10.5, fontWeight: selected ? 700 : 500, color: "var(--text)", lineHeight: 1.15, textAlign: "center" }}>
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {note && (
          <p style={{ marginTop: 12, fontSize: 12, color: "var(--accent)", fontWeight: 560 }} role="status">
            {note}
          </p>
        )}
      </div>
    </div>
  );
}

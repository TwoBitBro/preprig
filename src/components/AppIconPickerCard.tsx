"use client";

import { useEffect, useState } from "react";
import {
  APP_ICON_OPTIONS,
  getActiveAppIcon,
  isAppIconSwitcherAvailable,
  switchAppIcon,
} from "@/lib/native-app-icon";

function matchIconForTheme(themeId?: string): string {
  if (!themeId) return "default_dark";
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
  if (["edukids", "sage-glass", "sakura", "lavender", "sunshine", "ocean", "mint", "peach", "rosegold", "light", "pilrig-terracotta", "tromso-electric"].includes(themeId)) {
    return "default_light";
  }
  return "default_dark";
}

export default function AppIconPickerCard({ activeThemeId }: { activeThemeId?: string }) {
  const [available, setAvailable] = useState(false);
  const [activeId, setActiveId] = useState("default_dark");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    const isAndroid = isAppIconSwitcherAvailable();
    setAvailable(isAndroid);
    if (!isAndroid) return;
    void getActiveAppIcon().then((id) => setActiveId(id));
  }, []);

  const handlePick = async (iconId: string, label: string) => {
    if (!available) return;
    if (iconId === activeId || busyId) return;
    setBusyId(iconId);
    setNote("");
    const ok = await switchAppIcon(iconId);
    setBusyId(null);
    if (ok) {
      setActiveId(iconId);
      setNote(`Icon switched to ${label}. Your home screen updates in ~1 second.`);
    } else {
      setNote("Could not switch app icon on this device.");
    }
  };

  const handleMatchTheme = async () => {
    const targetId = matchIconForTheme(activeThemeId);
    const opt = APP_ICON_OPTIONS.find((o) => o.id === targetId);
    if (!opt) return;
    if (!available) {
      setActiveId(targetId);
      setNote(`Matched preview to ${opt.label}.`);
      return;
    }
    await handlePick(opt.id, opt.label);
  };

  return (
    <section className="surface settings-card" id="app-icon-picker">
      <div className="section-head" style={{ gap: 10, flexWrap: "wrap" }}>
        <div>
          <div className="section-kicker">LAUNCHER ICON</div>
          <h3>App Icon</h3>
        </div>
        <button
          type="button"
          className="subtle-button"
          onClick={() => void handleMatchTheme()}
          disabled={busyId !== null}
          style={{ fontSize: 12, minHeight: 32, padding: "0 12px", borderRadius: 999 }}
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
              gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))",
              gap: 10,
            }}
          >
            {APP_ICON_OPTIONS.filter((opt) => opt.group === group).map((opt) => {
              const selected = opt.id === activeId;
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
                    padding: "8px 6px",
                    borderRadius: 14,
                    border: selected
                      ? `2px solid ${opt.accent}`
                      : "1px solid var(--line)",
                    background: selected
                      ? `color-mix(in srgb, ${opt.accent} 14%, var(--panel))`
                      : "var(--panel-2, var(--panel))",
                    cursor: busyId ? "wait" : "pointer",
                    transition: "transform 0.14s ease, border-color 0.16s ease",
                  }}
                >
                  <img
                    src={opt.previewSrc}
                    alt={`${opt.label} app icon`}
                    width={52}
                    height={52}
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 13,
                      objectFit: "cover",
                      display: "block",
                    }}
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
    </section>
  );
}

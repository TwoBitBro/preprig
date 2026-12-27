"use client";

import { useState } from "react";
import type { ThemeCategory, ThemeOption } from "@/lib/themes";

type SpecialSubcategory = "all" | "bts" | "anime" | "gaming" | "comics";

const categories: { id: ThemeCategory; label: string }[] = [
  { id: "dark", label: "Dark Themes" },
  { id: "light", label: "Light Themes" },
  { id: "neutral", label: "Greyish & Neutral" },
  { id: "special", label: "Special Editions" },
];

const specialSubcategories: { id: SpecialSubcategory; label: string }[] = [
  { id: "all", label: "All Special" },
  { id: "bts", label: "BTS" },
  { id: "anime", label: "Anime" },
  { id: "gaming", label: "Gaming" },
  { id: "comics", label: "Comics & Movies" },
];

function isBtsTheme(id: string): boolean {
  return id === "army" || id.startsWith("army-");
}

function isAnimeTheme(id: string): boolean {
  return (
    id === "demon-slayer-tanjiro" ||
    id === "aot" ||
    id === "naruto" ||
    id === "one-piece" ||
    id === "bleach"
  );
}

function isGamingTheme(id: string): boolean {
  return id === "minecraft" || id === "minecraft-nether" || id === "minecraft-end" || id === "cyberpunk";
}

function isComicsTheme(id: string): boolean {
  return id === "spiderverse" || id === "gotham-noir";
}

export default function ThemeStudio({
  themes,
  selectedId,
  category,
  onCategoryChange,
  onSelect,
}: {
  themes: ThemeOption[];
  selectedId: string;
  category: ThemeCategory;
  onCategoryChange: (category: ThemeCategory) => void;
  onSelect: (id: string) => void;
}) {
  const [specialSub, setSpecialSub] = useState<SpecialSubcategory>("all");

  const visibleThemes = themes
    .filter((theme) => theme.category === category)
    .filter((theme) => {
      if (category !== "special" || specialSub === "all") return true;
      if (specialSub === "bts") return isBtsTheme(theme.id);
      if (specialSub === "gaming") return isGamingTheme(theme.id);
      if (specialSub === "comics") return isComicsTheme(theme.id);
      return isAnimeTheme(theme.id);
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section id="theme-studio" className="theme-setting" aria-labelledby="theme-studio-title">
      <div className="theme-studio-heading">
        <div>
          <b id="theme-studio-title">Theme Studio</b>
          <small>Choose a theme for your study space.</small>
        </div>
      </div>

      <div className="theme-category-tabs" role="tablist" aria-label="Theme categories">
        {categories.map((item) => (
          <button
            type="button"
            role="tab"
            aria-selected={category === item.id}
            className={category === item.id ? "selected" : ""}
            key={item.id}
            onClick={() => {
              onCategoryChange(item.id);
              if (item.id === "special") setSpecialSub("all");
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {category === "special" && (
        <div className="theme-subcat-tabs" role="tablist" aria-label="Special edition subcategories">
          {specialSubcategories.map((sub) => (
            <button
              type="button"
              role="tab"
              aria-selected={specialSub === sub.id}
              className={specialSub === sub.id ? "selected" : ""}
              key={sub.id}
              onClick={() => setSpecialSub(sub.id)}
            >
              {sub.label}
            </button>
          ))}
        </div>
      )}

      {selectedId === "spiderverse" && (
        <img
          src="/images/comics/spidey-chibi.png"
          alt=""
          aria-hidden="true"
          className="theme-studio-hanging-spidey"
        />
      )}
      {(selectedId === "minecraft" || selectedId === "minecraft-nether" || selectedId === "minecraft-end") && (
        <img
          src="/images/gaming/mc-steve-sit.png"
          alt=""
          aria-hidden="true"
          className="theme-studio-mc-steve"
        />
      )}
      <div className="theme-grid">
        {visibleThemes.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`theme-card ${selectedId === item.id ? "active" : ""}`}
            data-theme-id={item.id}
            aria-pressed={selectedId === item.id}
            onClick={() => onSelect(item.id)}
          >
            <div className={`theme-dashboard-preview ${item.id}`} style={{ backgroundColor: item.colors.background, color: item.colors.text, borderColor: item.colors.border }} aria-hidden="true">
              <span className="theme-preview-main">
                <i className="theme-preview-top" style={{ backgroundColor: item.colors.surface, borderColor: item.colors.border }} />
                <i
                  className="theme-preview-banner"
                  style={{
                    background: item.category === "special"
                      ? `linear-gradient(115deg, ${item.colors.accent} 0%, ${item.colors.secondary} 48%, ${item.colors.surface} 100%)`
                      : item.colors.accent,
                  }}
                >
                  {item.id === "minecraft-end" && <img src="/images/gaming/mc-end-portal.png" alt="" className="theme-preview-sticker" />}
                  {item.id === "minecraft-nether" && <img src="/images/gaming/mc-nether-portal.png" alt="" className="theme-preview-sticker" />}
                  {item.id === "minecraft" && <img src="/images/gaming/mc-pickaxe.png" alt="" className="theme-preview-sticker" />}
                  {item.id === "cyberpunk" && <img src="/images/gaming/cp-logo.png" alt="" className="theme-preview-sticker theme-preview-sticker--wide" />}
                  {item.id === "spiderverse" && <img src="/images/comics/spidey-drip.png" alt="" className="theme-preview-sticker" />}
                  {item.id === "gotham-noir" && <img src="/images/comics/gotham-drip.png" alt="" className="theme-preview-sticker" />}
                </i>
                <i className="theme-preview-title" style={{ backgroundColor: item.colors.text }} />
                <span className="theme-preview-stats">
                  <i style={{ backgroundColor: item.colors.surface, borderColor: item.colors.border }}><b style={{ backgroundColor: item.colors.accent }} /></i>
                  <i style={{ backgroundColor: item.colors.surface, borderColor: item.colors.border }}><b style={{ backgroundColor: item.colors.secondary }} /></i>
                  <i style={{ backgroundColor: item.colors.surface, borderColor: item.colors.border }}><b style={{ backgroundColor: item.colors.accent }} /></i>
                </span>
              </span>
              {item.category === "special" && (
                <span className="army-preview-mark" aria-hidden="true">
                  {item.id === "demon-slayer-tanjiro"
                    ? "DEMON · SLAYER"
                    : item.id === "aot"
                      ? "SURVEY CORPS"
                      : item.id === "naruto"
                        ? "HIDDEN LEAF"
                        : item.id === "one-piece"
                          ? "STRAW HAT"
                          : item.id === "bleach"
                            ? "SOUL REAPER"
                            : item.id === "minecraft"
                              ? "OVERWORLD"
                              : item.id === "minecraft-nether"
                                ? "NETHER"
                                : item.id === "minecraft-end"
                                  ? "THE END"
                                  : item.id === "cyberpunk"
                                ? "NIGHT CITY"
                                : item.id === "spiderverse"
                                  ? "SPIDER-VERSE"
                                  : item.id === "gotham-noir"
                                    ? "GOTHAM NOIR"
                                    : "♡ ✦ 7 ✦ ♡"}
                </span>
              )}
            </div>
            <span className="theme-card-label">{item.name}{selectedId === item.id ? " · Active" : ""}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

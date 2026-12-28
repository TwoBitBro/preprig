export type AnimeStickerPlacement = "header-badge" | "footer-left";

export type AnimeStickerAsset = {
  src: string;
  width: number;
  height: number;
};

type AnimeThemeId = "naruto" | "one-piece" | "bleach" | "minecraft" | "minecraft-nether" | "minecraft-end" | "cyberpunk" | "spiderverse" | "gotham-noir";

const animeStickers: Record<AnimeThemeId, Record<AnimeStickerPlacement, AnimeStickerAsset>> = {
  naruto: {
    "header-badge": { src: "/images/naruto/naruto-emblem.png", width: 512, height: 512 },
    "footer-left": { src: "/images/naruto/naruto-kurama-chibi.png", width: 475, height: 495 },
  },
  "one-piece": {
    "header-badge": { src: "/images/one-piece/op-logo-luffy.png", width: 629, height: 628 },
    "footer-left": { src: "/images/one-piece/op-merry.png", width: 640, height: 761 },
  },
  bleach: {
    "header-badge": { src: "/images/bleach/bleach-blade.png", width: 512, height: 512 },
    "footer-left": { src: "/images/bleach/bleach-mask.png", width: 512, height: 512 },
  },
  minecraft: {
    "header-badge": { src: "/images/gaming/mc-logo.png", width: 560, height: 140 },
    "footer-left": { src: "/images/gaming/mc-creeper.png", width: 420, height: 420 },
  },
  "minecraft-nether": {
    "header-badge": { src: "/images/gaming/mc-logo.png", width: 560, height: 140 },
    "footer-left": { src: "/images/gaming/mc-magma.png", width: 320, height: 320 },
  },
  "minecraft-end": {
    "header-badge": { src: "/images/gaming/mc-logo.png", width: 560, height: 140 },
    "footer-left": { src: "/images/gaming/mc-baby-dragon.png", width: 380, height: 380 },
  },
  cyberpunk: {
    "header-badge": { src: "/images/gaming/cp-logo.png", width: 600, height: 220 },
    "footer-left": { src: "/images/gaming/cp-helmet.png", width: 420, height: 420 },
  },
  spiderverse: {
    "header-badge": { src: "/images/comics/spidey-drip.png", width: 420, height: 420 },
    "footer-left": { src: "/images/comics/spidey-ink.png", width: 420, height: 420 },
  },
  "gotham-noir": {
    "header-badge": { src: "/images/comics/gotham-drip.png", width: 340, height: 460 },
    "footer-left": { src: "/images/comics/gotham-splatter.png", width: 420, height: 260 },
  },
};

export function isNewAnimeTheme(themeId: string): themeId is AnimeThemeId {
  return (
    themeId === "naruto" ||
    themeId === "one-piece" ||
    themeId === "bleach" ||
    themeId === "minecraft" ||
    themeId === "minecraft-nether" ||
    themeId === "minecraft-end" ||
    themeId === "cyberpunk" ||
    themeId === "spiderverse" ||
    themeId === "gotham-noir"
  );
}

export function getAnimeThemeSticker(
  themeId: string,
  placement: AnimeStickerPlacement,
): AnimeStickerAsset | undefined {
  if (!isNewAnimeTheme(themeId)) return undefined;
  return animeStickers[themeId][placement];
}

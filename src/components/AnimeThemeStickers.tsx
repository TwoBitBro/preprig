"use client";

import Image from "next/image";
import {
  getAnimeThemeSticker,
  type AnimeStickerPlacement,
} from "@/lib/anime-theme-stickers";
import { triggerStickerFx } from "@/lib/sticker-fx";

/**
 * Strictly theme-scoped sticker badges for Naruto, One Piece, and Bleach.
 * Renders nothing on any other theme.
 */
export default function AnimeThemeStickers({
  themeId,
  placement,
}: {
  themeId: string;
  placement: AnimeStickerPlacement;
}) {
  const sticker = getAnimeThemeSticker(themeId, placement);
  if (!sticker) return null;

  // Naruto: written NARUTO logo FIRST, then Hidden Leaf headband emblem!
  if (themeId === "naruto" && placement === "header-badge") {
    return (
      <div className="anime-theme-sticker-pair anime-theme-sticker-pair--naruto" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--naruto-logo">
          <Image
            className="anime-theme-sticker-img"
            src="/images/naruto/naruto-logo.png"
            alt=""
            width={735}
            height={359}
            unoptimized
            loading="eager"
          />
        </div>
        <div className="anime-theme-sticker anime-theme-sticker--header-badge anime-theme-sticker--naruto">
          <Image
            className="anime-theme-sticker-img"
            src={sticker.src}
            alt=""
            width={sticker.width}
            height={sticker.height}
            unoptimized
            loading="eager"
          />
        </div>
      </div>
    );
  }

  // One Piece: written ONE PIECE logo (with peeking Luffy) FIRST, then Straw Hat skull!
  if (themeId === "one-piece" && placement === "header-badge") {
    return (
      <div className="anime-theme-sticker-pair anime-theme-sticker-pair--one-piece" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--op-logo">
          <Image
            className="anime-theme-sticker-img"
            src="/images/one-piece/op-logo-luffy.png"
            alt=""
            width={629}
            height={628}
            unoptimized
            loading="eager"
          />
        </div>
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--op-jolly">
          <Image
            className="anime-theme-sticker-img"
            src="/images/one-piece/op-jolly.png"
            alt=""
            width={600}
            height={538}
            unoptimized
            loading="eager"
          />
        </div>
      </div>
    );
  }

  // Gotham Noir: glowing Signal-Gold dripping bat + moody monochrome noir detective portrait!
  if (themeId === "gotham-noir" && placement === "header-badge") {
    return (
      <div className="anime-theme-sticker-pair anime-theme-sticker-pair--gotham" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--gotham-drip">
          <Image
            className="anime-theme-sticker-img"
            src="/images/comics/gotham-drip.png"
            alt=""
            width={340}
            height={460}
            unoptimized
            loading="eager"
          />
        </div>
        <div className="anime-theme-sticker anime-theme-sticker--gotham-detective">
          <Image
            className="anime-theme-sticker-img"
            src="/images/comics/gotham-detective.png"
            alt=""
            width={300}
            height={360}
            unoptimized
            loading="eager"
          />
        </div>
      </div>
    );
  }

  // Cyberpunk: Cyberpunk 2077 logo + neon Edgerunners glyph side-by-side!
  if (themeId === "cyberpunk" && placement === "header-badge") {
    return (
      <div className="anime-theme-sticker-pair anime-theme-sticker-pair--cyberpunk" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--cp-logo">
          <Image
            className="anime-theme-sticker-img"
            src="/images/gaming/cp-logo.png"
            alt=""
            width={600}
            height={220}
            unoptimized
            loading="eager"
          />
        </div>
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--cp-glyph">
          <Image
            className="anime-theme-sticker-img"
            src="/images/gaming/cp-glyph.png"
            alt=""
            width={280}
            height={420}
            unoptimized
            loading="eager"
          />
        </div>
      </div>
    );
  }

  // Spider-Verse: ONLY the peeking Spider-Man slit in the header (drip & chibi removed from this spot).
  if (themeId === "spiderverse" && placement === "header-badge") {
    return (
      <div className="anime-theme-sticker-pair anime-theme-sticker-pair--spiderverse" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--spidey-peek">
          <Image
            className="anime-theme-sticker-img"
            src="/images/comics/spidey-peek.png"
            alt=""
            width={520}
            height={170}
            unoptimized
            loading="eager"
          />
        </div>
      </div>
    );
  }

  // Minecraft dimensions: keep MINECRAFT logo in header; Steve moved to Theme Studio!
  if (themeId === "minecraft" && placement === "header-badge") {
    return (
      <div className="anime-theme-sticker-pair anime-theme-sticker-pair--minecraft" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--mc-logo">
          <Image className="anime-theme-sticker-img" src="/images/gaming/mc-logo.png" alt="" width={560} height={140} unoptimized loading="eager" />
        </div>
      </div>
    );
  }
  if (themeId === "minecraft-nether" && placement === "header-badge") {
    return (
      <div className="anime-theme-sticker-pair anime-theme-sticker-pair--minecraft" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--mc-logo">
          <Image className="anime-theme-sticker-img" src="/images/gaming/mc-logo.png" alt="" width={560} height={140} unoptimized loading="eager" />
        </div>
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--mc-portal">
          <Image className="anime-theme-sticker-img" src="/images/gaming/mc-nether-portal.png" alt="" width={260} height={380} unoptimized loading="eager" />
        </div>
      </div>
    );
  }
  if (themeId === "minecraft-end" && placement === "header-badge") {
    return (
      <div className="anime-theme-sticker-pair anime-theme-sticker-pair--minecraft" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--mc-logo">
          <Image className="anime-theme-sticker-img" src="/images/gaming/mc-logo.png" alt="" width={560} height={140} unoptimized loading="eager" />
        </div>
        <div className="anime-theme-sticker anime-theme-sticker--raw anime-theme-sticker--mc-end-portal">
          <Image className="anime-theme-sticker-img" src="/images/gaming/mc-end-portal.png" alt="" width={420} height={260} unoptimized loading="eager" />
        </div>
      </div>
    );
  }

  // Bleach: display Ichigo Zangetsu blade AND black-flames Hollow crest side-by-side.
  if (themeId === "bleach" && placement === "header-badge") {
    return (
      <div className="anime-theme-sticker-pair anime-theme-sticker-pair--bleach" aria-hidden="true">
        <div className="anime-theme-sticker anime-theme-sticker--header-badge anime-theme-sticker--bleach">
          <Image
            className="anime-theme-sticker-img"
            src={sticker.src}
            alt=""
            width={sticker.width}
            height={sticker.height}
            sizes="(max-width: 600px) 48px, 68px"
            unoptimized
            loading="eager"
          />
        </div>
        <div className="anime-theme-sticker anime-theme-sticker--header-badge anime-theme-sticker--bleach anime-theme-sticker--bleach-flames">
          <Image
            className="anime-theme-sticker-img"
            src="/images/bleach/bleach-flames.png"
            alt=""
            width={400}
            height={560}
            sizes="(max-width: 600px) 48px, 68px"
            unoptimized
            loading="eager"
          />
        </div>
      </div>
    );
  }

  const isInteractive = placement === "footer-left";
  return (
    <div
      className={`anime-theme-sticker anime-theme-sticker--${placement} anime-theme-sticker--${themeId}${isInteractive ? " is-fx-trigger" : ""}`}
      role={isInteractive ? "button" : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      aria-label={isInteractive ? "Tap for theme effect" : undefined}
      aria-hidden={isInteractive ? undefined : true}
      onClick={isInteractive ? () => triggerStickerFx(themeId) : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                triggerStickerFx(themeId);
              }
            }
          : undefined
      }
    >
      <Image
        className="anime-theme-sticker-img"
        src={sticker.src}
        alt=""
        width={sticker.width}
        height={sticker.height}
        sizes={placement === "header-badge" ? "(max-width: 600px) 52px, 68px" : "(max-width: 600px) 60px, 78px"}
        unoptimized
        loading="eager"
      />
    </div>
  );
}

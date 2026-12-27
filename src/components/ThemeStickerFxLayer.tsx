"use client";

import { useEffect, useRef, useState } from "react";
import { playStickerSfx, STICKER_FX_MAP, type StickerFxConfig } from "@/lib/sticker-fx";

type ActiveFx = StickerFxConfig & { key: number };

export default function ThemeStickerFxLayer() {
  const [active, setActive] = useState<ActiveFx | null>(null);
  const cooldownRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const onFx = (event: Event) => {
      const now = Date.now();
      if (now - cooldownRef.current < 850) return;
      cooldownRef.current = now;

      const themeId = String((event as CustomEvent<{ themeId?: string }>).detail?.themeId || "");
      const cfg = STICKER_FX_MAP[themeId];
      if (!cfg) return;

      playStickerSfx(cfg.kind);
      setActive({ ...cfg, key: now });

      if (cfg.shake) {
        document.body.classList.remove("sos-fx-shake");
        // Force reflow so repeat triggers shake cleanly.
        void document.body.offsetWidth;
        document.body.classList.add("sos-fx-shake");
        window.setTimeout(() => {
          document.body.classList.remove("sos-fx-shake");
        }, 380);
      }

      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setActive(null), 2200);
    };

    window.addEventListener("studentos-sticker-fx", onFx);
    return () => {
      window.removeEventListener("studentos-sticker-fx", onFx);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      document.body.classList.remove("sos-fx-shake");
    };
  }, []);

  if (!active) return null;

  return (
    <div
      key={active.key}
      className={`sticker-fx-stage sticker-fx--${active.kind}`}
      style={{ ["--fx-color" as string]: active.color }}
      aria-live="polite"
    >
      <div className="sticker-fx-ring" aria-hidden="true" />
      <div className="sticker-fx-burst" aria-hidden="true">
        <i /><i /><i /><i /><i /><i />
      </div>
      <span className="sticker-fx-pop" aria-hidden="true">{active.popText}</span>
      <div className="sticker-fx-toast">{active.toast}</div>
    </div>
  );
}

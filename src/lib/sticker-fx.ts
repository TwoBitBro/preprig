export type StickerFxKind =
  | "boom"
  | "ember"
  | "teleport"
  | "glitch"
  | "thwip"
  | "signal"
  | "rumble"
  | "poof"
  | "wave"
  | "slash"
  | "breath"
  | "hearts";

export type StickerFxConfig = {
  kind: StickerFxKind;
  popText: string;
  toast: string;
  color: string;
  shake?: boolean;
};

export const STICKER_FX_MAP: Record<string, StickerFxConfig> = {
  minecraft: {
    kind: "boom",
    popText: "BOOM!",
    toast: "Hiss... BOOM! Lock in for 25 min.",
    color: "#22c55e",
    shake: true,
  },
  "minecraft-nether": {
    kind: "ember",
    popText: "WHOOSH!",
    toast: "Ember surge — forge your focus.",
    color: "#f97316",
  },
  "minecraft-end": {
    kind: "teleport",
    popText: "WARP!",
    toast: "Ender Pearl jump — eyes on the goal.",
    color: "#c084fc",
  },
  cyberpunk: {
    kind: "glitch",
    popText: "SYNC!",
    toast: "Neural link active, runner.",
    color: "#facc15",
  },
  spiderverse: {
    kind: "thwip",
    popText: "THWIP!",
    toast: "Anyone can pass the exam.",
    color: "#ef4444",
  },
  "gotham-noir": {
    kind: "signal",
    popText: "SIGNAL!",
    toast: "The night is yours — focus up.",
    color: "#eab308",
  },
  aot: {
    kind: "rumble",
    popText: "RUMBLE!",
    toast: "Dedicate your heart — one more page, Scout!",
    color: "#c6915f",
    shake: true,
  },
  naruto: {
    kind: "poof",
    popText: "POOF!",
    toast: "Believe it! Shadow-clone your revision.",
    color: "#fb923c",
  },
  "one-piece": {
    kind: "wave",
    popText: "SET SAIL!",
    toast: "Full sail ahead — one chapter at a time.",
    color: "#38bdf8",
  },
  bleach: {
    kind: "slash",
    popText: "SLASH!",
    toast: "Sharpen your blade — clean focus session.",
    color: "#60a5fa",
  },
  "demon-slayer-tanjiro": {
    kind: "breath",
    popText: "BREATHE!",
    toast: "Total Concentration — steady pages.",
    color: "#14b8a6",
  },
  army: {
    kind: "hearts",
    popText: "💜 7",
    toast: "Borahae! Small steps still count.",
    color: "#a855f7",
  },
  "army-love-yourself": {
    kind: "hearts",
    popText: "LOVE!",
    toast: "Be kind to yourself while you study.",
    color: "#f472b6",
  },
  "army-map-soul": {
    kind: "hearts",
    popText: "✦ 7",
    toast: "Map out one small win today.",
    color: "#818cf8",
  },
  "army-spring-day": {
    kind: "hearts",
    popText: "🌸",
    toast: "Spring comes after every hard exam.",
    color: "#f9a8d4",
  },
  "army-dynamite": {
    kind: "hearts",
    popText: "SHINING!",
    toast: "Light it up — you've got this!",
    color: "#fbbf24",
  },
};

export function triggerStickerFx(themeId: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("studentos-sticker-fx", { detail: { themeId } }));
}

export function playStickerSfx(kind: StickerFxKind) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const makeTone = (
      type: OscillatorType,
      f1: number,
      f2: number,
      dur: number,
      vol = 0.08,
      delay = 0,
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, f2), now + delay + dur);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(vol, now + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    const makeNoiseBurst = (dur: number, vol = 0.09, cutoff = 900) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(cutoff, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      src.stop(now + dur + 0.02);
    };

    if (kind === "boom") {
      makeNoiseBurst(0.28, 0.14, 1400);
      makeTone("sawtooth", 140, 36, 0.3, 0.09);
    } else if (kind === "rumble") {
      makeTone("triangle", 95, 34, 0.42, 0.11);
      makeNoiseBurst(0.32, 0.07, 420);
    } else if (kind === "thwip") {
      makeTone("triangle", 920, 210, 0.11, 0.08);
      makeNoiseBurst(0.09, 0.05, 2200);
    } else if (kind === "glitch") {
      makeTone("square", 880, 1240, 0.06, 0.05, 0);
      makeTone("square", 520, 310, 0.07, 0.05, 0.05);
    } else if (kind === "slash") {
      makeNoiseBurst(0.14, 0.08, 3200);
      makeTone("sawtooth", 1400, 320, 0.12, 0.05);
    } else if (kind === "teleport") {
      makeTone("sine", 340, 1080, 0.14, 0.07, 0);
      makeTone("sine", 1080, 520, 0.16, 0.06, 0.1);
    } else if (kind === "poof") {
      makeNoiseBurst(0.18, 0.07, 1600);
      makeTone("sine", 420, 180, 0.1, 0.05);
    } else if (kind === "ember" || kind === "breath" || kind === "wave") {
      makeNoiseBurst(0.22, 0.05, 1100);
      makeTone("sine", 440, 660, 0.2, 0.05);
    } else {
      makeTone("sine", 660, 990, 0.12, 0.06, 0);
      makeTone("sine", 880, 1320, 0.16, 0.05, 0.08);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 650);
  } catch {
    // Autoplay may be blocked — skip silently.
  }
}

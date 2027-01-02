"use client";

import { useState } from "react";

type FocusStoryProps = {
  todayMinutes: number;
  totalMinutes: number;
  dailyGoalMinutes: number;
  tasksDone: number;
  displayName?: string;
};

function fmtDuration(mins: number): string {
  const safe = Math.max(0, Math.round(mins));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export default function FocusStoryCardButton({
  todayMinutes,
  totalMinutes,
  dailyGoalMinutes,
  tasksDone,
  displayName,
}: FocusStoryProps) {
  const [busy, setBusy] = useState(false);

  const handleShareStory = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const styles = getComputedStyle(document.querySelector(".app-shell") || document.documentElement);
      const bg = (styles.getPropertyValue("--bg") || "#110a08").trim() || "#110a08";
      const panel = (styles.getPropertyValue("--panel") || "#1c120e").trim() || "#1c120e";
      const text = (styles.getPropertyValue("--text") || "#fff8f1").trim() || "#fff8f1";
      const muted = (styles.getPropertyValue("--muted") || "#cbbab0").trim() || "#cbbab0";
      const accent =
        (styles.getPropertyValue("--craft-accent") || styles.getPropertyValue("--accent") || "#f97316").trim() ||
        "#f97316";

      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Background
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1920);

      // Ambient bottom horizon glow
      const glow = ctx.createRadialGradient(540, 1860, 80, 540, 1860, 1100);
      glow.addColorStop(0, accent);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1080, 1920);
      ctx.globalAlpha = 1;

      // Soft top glow behind ring
      const topGlow = ctx.createRadialGradient(540, 740, 40, 540, 740, 520);
      topGlow.addColorStop(0, accent);
      topGlow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = topGlow;
      ctx.fillRect(0, 0, 1080, 1920);
      ctx.globalAlpha = 1;

      ctx.textAlign = "center";

      // Date eyebrow
      const todayLabel = new Date().toLocaleDateString("en-US", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).toUpperCase();

      ctx.fillStyle = accent;
      ctx.font = "800 32px system-ui, -apple-system, sans-serif";
      ctx.fillText(`TODAY'S STUDY · ${todayLabel}`, 540, 230);

      // Subtitle
      ctx.fillStyle = text;
      ctx.font = "700 54px system-ui, -apple-system, sans-serif";
      ctx.fillText(displayName ? `${displayName} locked in` : "Daily Focus Recap", 540, 330);

      // Hero Focus Ring
      const cx = 540;
      const cy = 760;
      const r = 270;
      const pct = dailyGoalMinutes > 0 ? Math.min(1, todayMinutes / dailyGoalMinutes) : 0;

      ctx.lineWidth = 34;
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineCap = "round";
      ctx.strokeStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.max(0.06, pct) * Math.PI * 2);
      ctx.stroke();

      // Ring text
      ctx.fillStyle = muted;
      ctx.font = "700 30px system-ui, -apple-system, sans-serif";
      ctx.fillText("FOCUSED TODAY", cx, cy - 72);

      ctx.fillStyle = text;
      ctx.font = "900 132px system-ui, -apple-system, sans-serif";
      ctx.fillText(fmtDuration(todayMinutes), cx, cy + 44);

      ctx.fillStyle = accent;
      ctx.font = "700 34px system-ui, -apple-system, sans-serif";
      ctx.fillText(`${Math.round(pct * 100)}% of ${fmtDuration(dailyGoalMinutes)} goal`, cx, cy + 124);

      // Two clean stat cards
      const stats = [
        { k: "TOTAL ON DEVICE", v: fmtDuration(totalMinutes), x: 110 },
        { k: "TASKS COMPLETED", v: `${tasksDone}`, x: 560 },
      ];
      for (const st of stats) {
        ctx.fillStyle = panel;
        ctx.beginPath();
        ctx.roundRect(st.x, 1180, 410, 210, 34);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = muted;
        ctx.font = "700 24px system-ui, -apple-system, sans-serif";
        ctx.fillText(st.k, st.x + 205, 1252);

        ctx.fillStyle = text;
        ctx.font = "900 68px system-ui, -apple-system, sans-serif";
        ctx.fillText(st.v, st.x + 205, 1340);
      }

      // Brand watermark
      ctx.fillStyle = text;
      ctx.font = "900 62px system-ui, -apple-system, sans-serif";
      ctx.fillText("PrepRig", 540, 1665);

      ctx.fillStyle = muted;
      ctx.font = "600 30px system-ui, -apple-system, sans-serif";
      ctx.fillText("preprig.vercel.app · Build Your Study Setup.", 540, 1726);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png"),
      );
      if (!blob) return;

      const fileName = `preprig-focus-story-${new Date().toISOString().slice(0, 10)}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({
          files: [file],
          title: "My PrepRig Focus Story",
          text: `Focused ${fmtDuration(todayMinutes)} today on PrepRig! https://preprig.vercel.app`,
        });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Ignore user-canceled share sheets.
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      className="subtle-button"
      onClick={() => void handleShareStory()}
      disabled={busy}
      style={{ marginTop: 6 }}
      title="Download or share a 9:16 study card for WhatsApp Status or Instagram Story"
    >
      {busy ? "Creating card…" : "Share Story Card"}
    </button>
  );
}

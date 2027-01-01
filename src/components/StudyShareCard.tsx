"use client";

import { useMemo, useState } from "react";

export type StudyBadge = {
  id: string;
  label: string;
  desc: string;
  unlocked: boolean;
};

export default function StudyShareCard({
  displayName,
  focusMinutesWeek,
  streakDays,
  completedTasks,
}: {
  displayName?: string;
  focusMinutesWeek: number;
  streakDays: number;
  completedTasks: number;
}) {
  const [note, setNote] = useState("");

  const badges = useMemo<StudyBadge[]>(
    () => [
      { id: "first", label: "First Step", desc: "Complete 1 task", unlocked: completedTasks >= 1 },
      { id: "hour", label: "Focused Hour", desc: "60m focus this week", unlocked: focusMinutesWeek >= 60 },
      { id: "streak3", label: "3-Day Spark", desc: "3-day study streak", unlocked: streakDays >= 3 },
      { id: "streak7", label: "7-Day Flame", desc: "7-day study streak", unlocked: streakDays >= 7 },
      { id: "deep5h", label: "Deep Scholar", desc: "5h focus this week", unlocked: focusMinutesWeek >= 300 },
      { id: "tasks10", label: "Task Crusher", desc: "10 tasks done", unlocked: completedTasks >= 10 },
    ],
    [completedTasks, focusMinutesWeek, streakDays]
  );

  const exportCard = () => {
    try {
      const css = getComputedStyle(document.documentElement);
      const bg = css.getPropertyValue("--bg").trim() || "#060414";
      const accent = css.getPropertyValue("--accent").trim() || "#7c5cff";
      const text = css.getPropertyValue("--text").trim() || "#f8fafc";
      const muted = css.getPropertyValue("--muted").trim() || "#a5b4fc";

      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1920);

      const grad = ctx.createRadialGradient(540, 620, 60, 540, 620, 680);
      grad.addColorStop(0, `${accent}44`);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      ctx.textAlign = "center";
      ctx.fillStyle = muted;
      ctx.font = "700 30px system-ui, -apple-system, sans-serif";
      ctx.fillText("WEEKLY STUDY CARD", 540, 290);

      ctx.fillStyle = text;
      ctx.font = "900 84px system-ui, -apple-system, sans-serif";
      ctx.fillText(displayName || "Student", 540, 395);

      const hrs = Math.floor(focusMinutesWeek / 60);
      const mins = focusMinutesWeek % 60;
      const focusLabel = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;

      const stats = [
        { k: "FOCUS THIS WEEK", v: focusLabel },
        { k: "CURRENT STREAK", v: `${streakDays} ${streakDays === 1 ? "day" : "days"}` },
        { k: "TASKS COMPLETED", v: String(completedTasks) },
      ];

      stats.forEach((st, i) => {
        const y = 620 + i * 270;
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        ctx.beginPath();
        ctx.roundRect(140, y, 800, 210, 42);
        ctx.fill();
        ctx.strokeStyle = `${accent}66`;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = muted;
        ctx.font = "700 28px system-ui, -apple-system, sans-serif";
        ctx.fillText(st.k, 540, y + 72);
        ctx.fillStyle = text;
        ctx.font = "900 88px system-ui, -apple-system, sans-serif";
        ctx.fillText(st.v, 540, y + 168);
      });

      ctx.fillStyle = accent;
      ctx.font = "800 54px system-ui, -apple-system, sans-serif";
      ctx.fillText("studentOS", 540, 1620);

      ctx.fillStyle = muted;
      ctx.font = "600 28px system-ui, -apple-system, sans-serif";
      ctx.fillText("sakaluosstudent.vercel.app · Free Study Tool", 540, 1678);

      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = "student-os-weekly-card.png";
      a.click();
      setNote("Weekly Study Card saved — ready for WhatsApp Status or Instagram Story!");
    } catch {
      setNote("Could not export card on this device.");
    }
  };

  return (
    <div className="surface" style={{ padding: 18, marginTop: 18, display: "grid", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <div className="section-kicker">100% LOCAL · 0 SERVER STORAGE</div>
          <h3 style={{ margin: 0 }}>Streaks, Badges &amp; Weekly Study Card</h3>
        </div>
        <button type="button" className="primary-btn" onClick={exportCard}>
          Share Weekly Card
        </button>
      </div>

      {note && <p style={{ margin: 0, fontSize: 12.5, color: "var(--accent)" }}>{note}</p>}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 10,
        }}
      >
        {badges.map((b) => (
          <div
            key={b.id}
            style={{
              padding: 12,
              borderRadius: 12,
              border: `1px solid ${b.unlocked ? "var(--accent)" : "var(--line)"}`,
              background: b.unlocked
                ? "color-mix(in srgb, var(--accent) 14%, transparent)"
                : "transparent",
              opacity: b.unlocked ? 1 : 0.55,
            }}
          >
            <b style={{ display: "block", fontSize: 13 }}>{b.label}</b>
            <small style={{ color: "var(--muted)", fontSize: 11.5 }}>{b.desc}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

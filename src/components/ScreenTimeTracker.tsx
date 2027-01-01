"use client";

import { useEffect, useMemo, useState } from "react";
import { getRecord, putRecord, type StoredRecord } from "@/lib/storage/storageService";

const STORAGE_KEY = "student-os-screentime-v1";

type ScreenTimeRecord = StoredRecord & {
  dailyLimitMinutes: number;
  dailySeconds: Record<string, number>;
  toolSeconds: Record<string, number>;
};

function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h > 0) return `${h}h ${rem}m`;
  if (m > 0) return `${m}m`;
  return `${Math.max(0, Math.floor(sec))}s`;
}

export default function ScreenTimeTracker({ currentView }: { currentView: string }) {
  const [data, setData] = useState<ScreenTimeRecord>({
    id: STORAGE_KEY,
    updatedAt: new Date().toISOString(),
    dailyLimitMinutes: 180,
    dailySeconds: {},
    toolSeconds: {},
  });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const rec = await getRecord<ScreenTimeRecord>("metadata", STORAGE_KEY);
        if (active && rec) {
          setData({
            id: STORAGE_KEY,
            updatedAt: rec.updatedAt || new Date().toISOString(),
            dailyLimitMinutes: Number(rec.dailyLimitMinutes) || 180,
            dailySeconds: rec.dailySeconds || {},
            toolSeconds: rec.toolSeconds || {},
          });
        }
      } catch {
        // Offline default.
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Track active foreground time in 15s ticks while tab/app is visible (0 bytes server storage)
  useEffect(() => {
    if (!loaded) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setData((prev) => {
        const k = todayKey();
        const next: ScreenTimeRecord = {
          ...prev,
          updatedAt: new Date().toISOString(),
          dailySeconds: {
            ...prev.dailySeconds,
            [k]: (prev.dailySeconds[k] || 0) + 15,
          },
          toolSeconds: {
            ...prev.toolSeconds,
            [currentView]: (prev.toolSeconds[currentView] || 0) + 15,
          },
        };
        void putRecord("metadata", next);
        return next;
      });
    }, 15000);
    return () => window.clearInterval(timer);
  }, [loaded, currentView]);

  const tk = todayKey();
  const todaySec = data.dailySeconds[tk] || 0;
  const todayMin = Math.floor(todaySec / 60);
  const pct = Math.min(100, Math.round((todayMin / Math.max(15, data.dailyLimitMinutes)) * 100));

  const last7Days = useMemo(() => {
    const out: { label: string; sec: number; isToday: boolean }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = todayKey(d);
      out.push({
        label: d.toLocaleDateString("en-US", { weekday: "short" }),
        sec: data.dailySeconds[k] || 0,
        isToday: i === 0,
      });
    }
    return out;
  }, [data.dailySeconds]);

  const maxWeekSec = Math.max(60, ...last7Days.map((x) => x.sec));
  const topTools = useMemo(
    () =>
      Object.entries(data.toolSeconds)
        .filter(([, s]) => s > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6),
    [data.toolSeconds]
  );

  const setLimit = (mins: number) => {
    setData((prev) => {
      const next = { ...prev, dailyLimitMinutes: mins, updatedAt: new Date().toISOString() };
      void putRecord("metadata", next);
      return next;
    });
  };

  return (
    <div className="page-content tool-page">
      <div className="section-head" style={{ marginBottom: 18 }}>
        <div>
          <div className="section-kicker">DIGITAL WELLBEING · 100% LOCAL</div>
          <h1 style={{ margin: 0 }}>Screen Time</h1>
          <p style={{ margin: "6px 0 0", color: "var(--muted)", fontSize: 13.5 }}>
            Tracks your active study time inside Student OS privately on this device. Zero server storage.
          </p>
        </div>
      </div>

      <div className="surface" style={{ padding: 18, marginBottom: 16, display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
          <div>
            <small style={{ color: "var(--muted)", fontSize: 12 }}>Active time today</small>
            <div style={{ fontSize: 36, fontWeight: 850, fontVariantNumeric: "tabular-nums" }}>
              {fmtDuration(todaySec)}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <small style={{ color: "var(--muted)", fontSize: 12 }}>Daily limit</small>
            <div style={{ fontSize: 18, fontWeight: 750, color: pct >= 100 ? "#f59e0b" : "var(--accent)" }}>
              {data.dailyLimitMinutes / 60 >= 1
                ? `${(data.dailyLimitMinutes / 60).toFixed(data.dailyLimitMinutes % 60 === 0 ? 0 : 1)}h`
                : `${data.dailyLimitMinutes}m`}{" "}
              ({pct}%)
            </div>
          </div>
        </div>

        <div
          style={{
            height: 10,
            borderRadius: 999,
            background: "color-mix(in srgb, var(--line) 55%, transparent)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: "100%",
              borderRadius: 999,
              background: pct >= 100 ? "#f59e0b" : "var(--accent)",
              transition: "width 0.3s ease",
            }}
          />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <small style={{ color: "var(--muted)", marginRight: 4 }}>Daily goal:</small>
          {[60, 120, 180, 240, 300].map((m) => (
            <button
              key={m}
              type="button"
              className={data.dailyLimitMinutes === m ? "primary-btn" : "subtle-button"}
              style={{ padding: "6px 12px", fontSize: 12.5 }}
              onClick={() => setLimit(m)}
            >
              {m / 60}h
            </button>
          ))}
        </div>
      </div>

      <div className="surface" style={{ padding: 18, marginBottom: 16 }}>
        <div className="section-kicker" style={{ marginBottom: 12 }}>LAST 7 DAYS</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 10, alignItems: "end", height: 150 }}>
          {last7Days.map((d, i) => {
            const hPct = Math.max(6, Math.round((d.sec / maxWeekSec) * 100));
            return (
              <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end" }}>
                <small style={{ fontSize: 10.5, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
                  {d.sec >= 60 ? `${Math.round(d.sec / 60)}m` : ""}
                </small>
                <div
                  style={{
                    width: "100%",
                    maxWidth: 38,
                    height: `${hPct}%`,
                    borderRadius: 10,
                    background: d.isToday
                      ? "var(--accent)"
                      : "color-mix(in srgb, var(--accent) 42%, transparent)",
                    transition: "height 0.25s ease",
                  }}
                />
                <small style={{ fontSize: 11.5, fontWeight: d.isToday ? 750 : 500, color: d.isToday ? "var(--text)" : "var(--muted)" }}>
                  {d.label}
                </small>
              </div>
            );
          })}
        </div>
      </div>

      <div className="surface" style={{ padding: 18 }}>
        <div className="section-kicker" style={{ marginBottom: 10 }}>MOST USED TOOLS</div>
        {topTools.length === 0 ? (
          <p style={{ margin: 0, color: "var(--muted)", fontSize: 13 }}>
            Keep studying — your top tools appear here automatically after your first minute.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {topTools.map(([tool, sec]) => (
              <div key={tool} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <b style={{ fontSize: 13.5 }}>{tool}</b>
                <span style={{ fontSize: 13, color: "var(--accent)", fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>
                  {fmtDuration(sec)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

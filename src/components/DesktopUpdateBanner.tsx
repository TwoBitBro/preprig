"use client";

import { useEffect, useState } from "react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { CURRENT_APP_VERSION } from "@/lib/app-version";

type DesktopPlatform = "windows" | "macos" | "linux";

type DesktopRelease = {
  version: string;
  platform: DesktopPlatform;
  notes: string;
  download_url: string;
};

function detectTauriDesktop(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
}

function detectDesktopPlatform(): DesktopPlatform {
  if (typeof navigator === "undefined") return "windows";
  const ua = (navigator.userAgent || "").toLowerCase();
  if (ua.includes("mac")) return "macos";
  if (ua.includes("linux")) return "linux";
  return "windows";
}

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da !== db) return da > db ? 1 : -1;
  }
  return 0;
}

/**
 * Platform-aware desktop auto-update modal (Tauri v2 only).
 * - Completely separate from Android APK updates (`public.app_releases`).
 * - Windows downloads `.exe`/`.msi`, macOS downloads `.dmg`, Linux downloads `.AppImage`.
 */
export default function DesktopUpdateBanner({ userId }: { userId?: string | null }) {
  const [release, setRelease] = useState<DesktopRelease | null>(null);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return;
    if (!detectTauriDesktop()) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const platform = detectDesktopPlatform();
    let active = true;
    const supabase = createSupabaseBrowserClient();

    void (async () => {
      try {
        const { data, error } = await supabase
          .from("desktop_releases")
          .select("version, platform, notes, download_url")
          .eq("platform", platform)
          .eq("is_latest", true)
          .limit(1)
          .maybeSingle();

        if (!active || error || !data?.download_url || !data?.version) return;
        if (compareSemver(String(data.version), CURRENT_APP_VERSION) <= 0) return;

        setRelease({
          version: String(data.version),
          platform,
          notes: String(data.notes || "A newer Student OS desktop build is ready."),
          download_url: String(data.download_url),
        });
      } catch {
        // Fail silently offline or if desktop_releases table isn't populated yet.
      }
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  if (!release) return null;

  const formatLabel =
    release.platform === "macos"
      ? "Download .dmg"
      : release.platform === "linux"
        ? "Download .AppImage"
        : "Download installer";

  return (
    <div className="app-update-backdrop" role="dialog" aria-modal="true" aria-label="Desktop update available" onClick={() => setRelease(null)}>
      <div className="app-update-modal" onClick={(e) => e.stopPropagation()}>
        <div className="app-update-head">
          <span className="app-update-pill">Desktop update</span>
          <h2>Version v{release.version} is ready</h2>
          <p className="app-update-meta">
            v{CURRENT_APP_VERSION} <span aria-hidden="true">→</span> <b>v{release.version}</b> ({release.platform})
          </p>
        </div>
        <div className="app-update-changelog">
          <div className="app-update-section-label">What&apos;s new</div>
          <p className="app-update-summary">{release.notes}</p>
        </div>
        <div className="app-update-footer">
          <button type="button" className="app-update-later" onClick={() => setRelease(null)}>
            Next time
          </button>
          <a
            className="app-update-btn"
            href={release.download_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setRelease(null)}
          >
            {formatLabel}
          </a>
        </div>
      </div>
    </div>
  );
}

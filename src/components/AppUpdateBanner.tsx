"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  CURRENT_APP_VERSION,
  CURRENT_APP_VERSION_CODE,
  dismissUpdate,
  isUpdateDismissed,
  type AppReleaseInfo,
} from "@/lib/app-version";
import { getNativeAppVersion } from "@/lib/native-app-icon";

function parseNotesLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•·]\s*/, "").trim())
    .filter(Boolean);
}

/**
 * Polished, theme-matched in-app Android update modal.
 * - Runs ONLY inside the native Android APK (never nags web users).
 * - Auto-detects the real installed version from Android PackageManager first,
 *   falling back to the bundled version constant only if unavailable.
 * - Checks Supabase `public.app_releases` (authenticated users only).
 * - Fails silently offline and renders clean plain-text highlights (zero raw HTML).
 */
export default function AppUpdateBanner({ userId }: { userId?: string | null }) {
  const [release, setRelease] = useState<AppReleaseInfo | null>(null);
  const [installedVersion, setInstalledVersion] = useState<string>(CURRENT_APP_VERSION);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return;
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    let active = true;
    const supabase = createSupabaseBrowserClient();

    void (async () => {
      try {
        const nativeVersion = await getNativeAppVersion();
        const currentCode = nativeVersion?.versionCode || CURRENT_APP_VERSION_CODE;
        const currentName = (nativeVersion?.versionName || CURRENT_APP_VERSION).trim();

        if (active) setInstalledVersion(currentName);

        const { data, error } = await supabase
          .from("app_releases")
          .select("version_code, version_name, notes, download_url, sha256")
          .eq("is_latest", true)
          .order("version_code", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!active || error || !data) return;
        const code = Number(data.version_code || 0);
        const name = String(data.version_name || "").trim();
        if (code <= currentCode) return;
        if (name && name === currentName) return;
        if (isUpdateDismissed(code)) return;
        if (!data.download_url) return;

        setRelease({
          version_code: code,
          version_name: String(data.version_name || ""),
          notes: String(data.notes || "A newer Student OS update is ready to install."),
          download_url: String(data.download_url),
          sha256: data.sha256 ? String(data.sha256) : null,
        });
      } catch {
        // Ignore offline/network errors silently.
      }
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  if (!release) return null;

  const lines = parseNotesLines(release.notes);
  const summary = lines.length === 1 ? lines[0] : "A fresh Student OS build is ready with improvements and polish.";
  const highlights = lines.length > 1 ? lines : [];

  function handleDismiss() {
    if (!release) return;
    dismissUpdate(release.version_code);
    setRelease(null);
  }

  function handleUpdateClick() {
    // Clear the modal immediately so resuming after download/install never leaves it stuck on screen.
    setRelease(null);
  }

  return (
    <div
      className="app-update-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-update-title"
      onClick={handleDismiss}
    >
      <div className="app-update-modal" onClick={(e) => e.stopPropagation()}>
        <div className="app-update-head">
          <span className="app-update-pill">
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
            Update available
          </span>
          <h2 id="app-update-title">Version v{release.version_name} is ready</h2>
          <p className="app-update-meta">
            v{installedVersion} <span aria-hidden="true">→</span> <b>v{release.version_name}</b>
          </p>
        </div>

        <div className="app-update-changelog">
          <div className="app-update-section-label">What&apos;s new</div>
          <p className="app-update-summary">{summary}</p>
          {highlights.length > 0 && (
            <ul className="app-update-list">
              {highlights.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="app-update-footer">
          <button
            type="button"
            className="app-update-later"
            onClick={handleDismiss}
          >
            Next time
          </button>
          <a
            className="app-update-btn"
            href={release.download_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleUpdateClick}
          >
            Update
          </a>
        </div>
      </div>
    </div>
  );
}

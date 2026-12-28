"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  CURRENT_APP_VERSION_CODE,
  dismissUpdate,
  isUpdateDismissed,
  type AppReleaseInfo,
} from "@/lib/app-version";

/**
 * Lightweight, theme-matched in-app Android update checker.
 * - Runs ONLY inside the native Android APK (never nags web users).
 * - Checks Supabase `public.app_releases` (authenticated users only, zero public scraping).
 * - Fails silently offline.
 */
export default function AppUpdateBanner({ userId }: { userId?: string | null }) {
  const [release, setRelease] = useState<AppReleaseInfo | null>(null);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return;
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    let active = true;
    const supabase = createSupabaseBrowserClient();

    void (async () => {
      try {
        const { data, error } = await supabase
          .from("app_releases")
          .select("version_code, version_name, notes, download_url, sha256")
          .eq("is_latest", true)
          .order("version_code", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!active || error || !data) return;
        const code = Number(data.version_code || 0);
        if (code <= CURRENT_APP_VERSION_CODE) return;
        if (isUpdateDismissed(code)) return;
        if (!data.download_url) return;

        setRelease({
          version_code: code,
          version_name: String(data.version_name || ""),
          notes: String(data.notes || "A newer Student OS update is ready."),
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

  return (
    <div className="app-update-banner" role="status" aria-live="polite">
      <div className="app-update-dot" aria-hidden="true" />
      <div className="app-update-body">
        <b>Update available · v{release.version_name}</b>
        <small>{release.notes}</small>
      </div>
      <div className="app-update-actions">
        <a
          className="app-update-btn"
          href={release.download_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Update
        </a>
        <button
          type="button"
          className="app-update-close"
          aria-label="Dismiss update notice"
          onClick={() => {
            dismissUpdate(release.version_code);
            setRelease(null);
          }}
        >
          ×
        </button>
      </div>
    </div>
  );
}

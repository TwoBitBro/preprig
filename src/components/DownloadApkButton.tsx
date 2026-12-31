"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";

const LATEST_APK_RELEASE_URL = "https://github.com/TwoBitBro/sakaluosstudent/releases/latest";

/**
 * Web-only "Download APK for Phone" button.
 * Hidden automatically inside the native Android APK and Tauri Desktop app.
 * Always points to GitHub Releases /latest so it never goes stale on new versions.
 */
export default function DownloadApkButton({ compact = false }: { compact?: boolean }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const isAndroidApp = Capacitor.isNativePlatform();
    const isTauri =
      typeof window !== "undefined" &&
      Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
    if (!isAndroidApp && !isTauri) {
      setShow(true);
    }
  }, []);

  if (!show) return null;

  return (
    <a
      href={LATEST_APK_RELEASE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Download Student OS APK for Android phone"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 9,
        width: "100%",
        padding: compact ? "10px 12px" : "12px 18px",
        marginBottom: compact ? 8 : 0,
        marginTop: compact ? 0 : 12,
        borderRadius: 12,
        textDecoration: "none",
        fontSize: compact ? 12.5 : 14,
        fontWeight: 700,
        color: "#ffffff",
        background: "linear-gradient(135deg, #7c5cff 0%, #5b4bdb 100%)",
        border: "1px solid rgba(167, 139, 250, 0.45)",
        boxShadow: "0 8px 22px rgba(124, 92, 255, 0.28)",
      }}
    >
      <svg
        width={compact ? 15 : 17}
        height={compact ? 15 : 17}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v12" />
        <path d="m7 10 5 5 5-5" />
        <path d="M5 21h14" />
      </svg>
      <span>Download APK for Phone</span>
    </a>
  );
}

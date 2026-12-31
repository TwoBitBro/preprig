"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";

const LATEST_APK_RELEASE_URL = "https://github.com/TwoBitBro/sakaluosstudent/releases/latest";

/**
 * Web-only Android APK download control.
 * - variant="topbar": compact pill beside the moon/bell icons (PC/desktop web > 900px only).
 * - variant="sidebar": shown in the side menu on phone/tablet web (<= 900px only).
 * - variant="login": full button on /login web view.
 * Always hidden inside the native Android APK and Tauri Desktop app.
 */
export default function DownloadApkButton({
  variant = "login",
}: {
  variant?: "topbar" | "sidebar" | "login";
}) {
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

  const icon = (size: number) => (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );

  if (variant === "topbar") {
    return (
      <a
        href={LATEST_APK_RELEASE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="sos-dl-topbar"
        aria-label="Download Student OS APK for Android phone"
        title="Download APK for Phone"
      >
        {icon(15)}
        <span>Download</span>
      </a>
    );
  }

  if (variant === "sidebar") {
    return (
      <a
        href={LATEST_APK_RELEASE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="sos-dl-sidebar"
        aria-label="Download Student OS APK for Android phone"
      >
        {icon(15)}
        <span>Download APK for Phone</span>
      </a>
    );
  }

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
        padding: "12px 18px",
        marginTop: 12,
        borderRadius: 12,
        textDecoration: "none",
        fontSize: 14,
        fontWeight: 700,
        color: "#ffffff",
        background: "linear-gradient(135deg, #7c5cff 0%, #5b4bdb 100%)",
        border: "1px solid rgba(167, 139, 250, 0.45)",
        boxShadow: "0 8px 22px rgba(124, 92, 255, 0.28)",
      }}
    >
      {icon(17)}
      <span>Download APK for Phone</span>
    </a>
  );
}

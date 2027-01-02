"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Capacitor } from "@capacitor/core";

type DetectedOS = "windows" | "macos" | "android";

function detectUserOS(): DetectedOS {
  if (typeof navigator === "undefined") return "windows";
  const ua = (navigator.userAgent || "").toLowerCase();
  if (ua.includes("android")) return "android";
  if (ua.includes("mac") && !ua.includes("iphone") && !ua.includes("ipad")) return "macos";
  return "windows";
}

/**
 * Web-only Download PrepRig control with a VS Code-inspired 3-platform picker modal.
 * - Clicking any Download trigger opens the modal showing Android (.apk), Windows (.exe),
 *   and macOS (.dmg — coming soon).
 * - Auto-detects the visitor's OS and highlights the recommended card in the active theme color.
 * - Clicking Android or Windows auto-downloads the latest release directly.
 * Always hidden inside native Android APK and Tauri Desktop app.
 */
export default function DownloadApkButton({
  variant = "login",
}: {
  variant?: "topbar" | "sidebar" | "login";
}) {
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  const [os, setOs] = useState<DetectedOS>("windows");

  useEffect(() => {
    const isAndroidApp = Capacitor.isNativePlatform();
    const isTauri =
      typeof window !== "undefined" &&
      Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
    if (!isAndroidApp && !isTauri) {
      setShow(true);
      setOs(detectUserOS());
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!show) return null;

  const dlIcon = (size: number) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );

  const modal =
    open && typeof document !== "undefined"
      ? createPortal(
          <div className="dl-modal-backdrop" role="presentation" onClick={() => setOpen(false)}>
            <div
              className="dl-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="dl-modal-title"
              onClick={(e) => e.stopPropagation()}
            >
              <button type="button" className="dl-modal-close" onClick={() => setOpen(false)} aria-label="Close download options">
                ×
              </button>

              <div className="dl-modal-head">
                <h2 id="dl-modal-title">Download PrepRig</h2>
                <p>Free, offline-first, and built for every study setup. Pick your platform — one click starts the latest download.</p>
              </div>

              <div className="dl-grid">
                {/* Windows */}
                <div className={`dl-card${os === "windows" ? " is-detected" : ""}`}>
                  <div className="dl-card-title">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M3 5.5 10.5 4.4v7.1H3V5.5zm8.5-1.2L21 3v8.5h-9.5V4.3zM3 12.5h7.5v7.1L3 18.5v-6zm8.5 0H21V21l-9.5-1.3v-7.2z" />
                    </svg>
                    <span>Windows</span>
                  </div>
                  <a href="/api/download-desktop" className={`dl-btn${os === "windows" ? " is-primary" : ""}`}>
                    <b>Download</b>
                    <small>x64 · Setup Installer (.exe)</small>
                  </a>
                  <span className="dl-meta">Windows 10 / 11 · Auto-latest</span>
                </div>

                {/* Android */}
                <div className={`dl-card${os === "android" ? " is-detected" : ""}`}>
                  <div className="dl-card-title">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M17.6 9.48l1.84-3.18a.63.63 0 1 0-1.09-.63l-1.88 3.24a11.46 11.46 0 0 0-8.94 0L5.65 5.67a.63.63 0 1 0-1.09.63L6.4 9.48A10.78 10.78 0 0 0 1 18h22a10.78 10.78 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z" />
                    </svg>
                    <span>Android</span>
                  </div>
                  <a href="/api/download-apk" className={`dl-btn${os === "android" ? " is-primary" : ""}`}>
                    <b>Download</b>
                    <small>Phone &amp; Tablet · Direct APK</small>
                  </a>
                  <span className="dl-meta">Android 8+ · Offline ready</span>
                </div>

                {/* macOS (Apple) */}
                <div className={`dl-card${os === "macos" ? " is-detected" : ""}`}>
                  <div className="dl-card-title">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M16.365 12.64c-.02-2.1 1.72-3.11 1.8-3.16-.98-1.44-2.52-1.64-3.06-1.66-1.3-.13-2.54.77-3.2.77-.66 0-1.68-.75-2.76-.73-1.42.02-2.73.83-3.46 2.1-1.48 2.56-.38 6.35 1.06 8.43.7 1.02 1.54 2.16 2.64 2.12 1.06-.04 1.46-.68 2.74-.68 1.28 0 1.64.68 2.76.66 1.14-.02 1.86-1.04 2.56-2.06.8-1.18 1.14-2.32 1.16-2.38-.03-.01-2.22-.85-2.24-3.41zM14.27 6.4c.58-.71.98-1.69.87-2.67-.84.03-1.86.56-2.46 1.27-.54.62-1.01 1.62-.88 2.57.94.07 1.89-.48 2.47-1.17z" />
                    </svg>
                    <span>macOS</span>
                  </div>
                  <a href="/api/download-macos" className={`dl-btn${os === "macos" ? " is-primary" : ""}`}>
                    <b>Download</b>
                    <small>Apple Silicon · .dmg</small>
                  </a>
                  <span className="dl-meta">macOS 12+ · Auto-latest</span>
                </div>
              </div>

              <a
                href="https://github.com/TwoBitBro/preprig/releases"
                target="_blank"
                rel="noopener noreferrer"
                className="dl-footer-bar"
              >
                <span><b>All downloads</b> · View release notes, checksums &amp; previous builds on GitHub</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>,
          document.body,
        )
      : null;

  if (variant === "topbar") {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="sos-dl-topbar"
          aria-label="Download PrepRig"
          title="Download PrepRig (Android, Windows, macOS)"
        >
          {dlIcon(15)}
          <span className="sos-dl-topbar-label">Download</span>
        </button>
        {modal}
      </>
    );
  }

  if (variant === "sidebar") {
    return (
      <>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="sos-dl-sidebar"
          aria-label="Download PrepRig"
        >
          {dlIcon(15)}
          <span>Download PrepRig</span>
        </button>
        {modal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="dl-login-trigger"
        aria-label="Download PrepRig app"
      >
        {dlIcon(17)}
        <span>Download PrepRig (Android / Windows)</span>
      </button>
      {modal}
    </>
  );
}

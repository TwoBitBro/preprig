"use client";

import { Capacitor } from "@capacitor/core";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Platform-aware startup branding:
 * - Native Android APK (phones & tablets, 100% offline): crisp full-screen
 *   responsive Sunset HTML/CSS splash (~3.2s once per cold session, zero crop).
 * - Website / PC / Tablet browser: compact Sunset sliding loading pill
 *   (ring -> checkmark -> smooth arc fly into the logo, zero full-screen curtain).
 */
export default function StartupBranding() {
  const pathname = usePathname();
  const isAuthPage = pathname === "/login" || pathname.startsWith("/auth/");
  const [hydrated, setHydrated] = useState(false);
  const [isNative, setIsNative] = useState(false);
  const [mounted, setMounted] = useState(true);
  const [phase, setPhase] = useState<"loading" | "flying" | "done">("loading");

  useEffect(() => {
    setHydrated(true);
    const native = Capacitor.isNativePlatform();
    setIsNative(native);
    if (native) {
      try {
        if (window.sessionStorage.getItem("preprig-splash-played") === "1") {
          setMounted(false);
          return;
        }
        window.sessionStorage.setItem("preprig-splash-played", "1");
      } catch {
        // Ignore storage errors and show splash once.
      }
    }
  }, []);

  useEffect(() => {
    if (isAuthPage || !hydrated) return;
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let flyTimer: number | undefined;
    let hideTimer: number | undefined;
    let fallbackTimer: number | undefined;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;

      if (motionPreference.matches) {
        setPhase("done");
        setMounted(false);
        return;
      }

      if (isNative) {
        setPhase("flying");
        hideTimer = window.setTimeout(() => {
          setPhase("done");
          flyTimer = window.setTimeout(() => setMounted(false), 380);
        }, 420);
        return;
      }

      // Website: morph loading ring -> checkmark, then fly along a smooth curved arc.
      setPhase("flying");
      hideTimer = window.setTimeout(() => {
        setPhase("done");
        flyTimer = window.setTimeout(() => setMounted(false), 140);
      }, 680);
    };

    if (isNative) {
      // Sweet-spot ~3.2s offline Sunset splash once per cold launch (phone & tablet).
      if (motionPreference.matches) {
        finish();
        return;
      }
      fallbackTimer = window.setTimeout(finish, 2650);
      return () => {
        if (flyTimer !== undefined) window.clearTimeout(flyTimer);
        if (hideTimer !== undefined) window.clearTimeout(hideTimer);
        if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      };
    }

    window.addEventListener("student-os:ready", finish, { once: true });

    if (document.documentElement.dataset.studentOsReady === "true") {
      finish();
    } else {
      fallbackTimer = window.setTimeout(finish, 1800);
    }

    return () => {
      window.removeEventListener("student-os:ready", finish);
      if (flyTimer !== undefined) window.clearTimeout(flyTimer);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
    };
  }, [isAuthPage, hydrated, isNative]);

  if (isAuthPage || !mounted) return null;

  // Before hydration, avoid any flash of the wrong splash style.
  if (!hydrated) return null;

  // Native Android APK (phone + tablet, 100% offline): crisp Sunset full-screen splash.
  if (isNative) {
    return (
      <div
        className={`startup-fly-overlay is-${phase}`}
        aria-hidden="true"
      >
        <div className="startup-fly-edge" />
        <div className="startup-sunset-hero">
          <div className="startup-sunset-icon">
            <img src="/branding/app-icon.png?v=preprig-sunset" alt="" />
          </div>
          <div className="startup-sunset-wordmark">
            Prep<span>Rig</span>
          </div>
          <div className="startup-sunset-divider">
            <i />
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" />
            </svg>
            <i />
          </div>
          <p className="startup-sunset-tagline">Build Your Study Setup.</p>
          <div className="startup-fly-pill">
            <span className="startup-fly-ring">
              {phase === "loading" ? (
                <svg viewBox="0 0 28 28" className="startup-fly-spinner">
                  <circle cx="14" cy="14" r="10" className="startup-ring-track" />
                  <circle cx="14" cy="14" r="10" className="startup-ring-arc" />
                </svg>
              ) : (
                <svg viewBox="0 0 28 28" className="startup-fly-check">
                  <circle cx="14" cy="14" r="11" className="startup-check-circle" />
                  <path d="M9.5 14.5l3 3 6-6.5" className="startup-check-mark" />
                </svg>
              )}
            </span>
            <span className="startup-fly-label">
              <small>{phase === "loading" ? "Opening workspace…" : "Ready"}</small>
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Website / PC / Tablet browser: compact Sunset sliding loading pill (no full-screen splash).
  return (
    <div
      className={`startup-web-overlay is-${phase}`}
      aria-hidden="true"
    >
      <div className="startup-fly-pill">
        <span className="startup-fly-ring">
          {phase === "loading" ? (
            <svg viewBox="0 0 28 28" className="startup-fly-spinner">
              <circle cx="14" cy="14" r="10" className="startup-ring-track" />
              <circle cx="14" cy="14" r="10" className="startup-ring-arc" />
            </svg>
          ) : (
            <svg viewBox="0 0 28 28" className="startup-fly-check">
              <circle cx="14" cy="14" r="11" className="startup-check-circle" />
              <path d="M9.5 14.5l3 3 6-6.5" className="startup-check-mark" />
            </svg>
          )}
        </span>
        <span className="startup-fly-label">
          <b>Prep<span>Rig</span></b>
          <small>{phase === "loading" ? "Loading workspace…" : "Ready"}</small>
        </span>
      </div>
    </div>
  );
}

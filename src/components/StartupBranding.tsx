"use client";

import { Capacitor } from "@capacitor/core";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Replaces the heavy video splash screen on the website with a lightweight,
 * theme-matched arc-flying loading pill + ring-to-checkmark animation
 * inspired by the motion craft video (arc path + ring draw + edge glow).
 * Native Android keeps its existing boot video splash intact.
 */
export default function StartupBranding() {
  const pathname = usePathname();
  const isAuthPage = pathname === "/login" || pathname.startsWith("/auth/");
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hydrated, setHydrated] = useState(false);
  const [isNative, setIsNative] = useState(false);
  const [mounted, setMounted] = useState(true);
  const [phase, setPhase] = useState<"loading" | "flying" | "done">("loading");
  const [videoReady, setVideoReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    setHydrated(true);
    const native = Capacitor.isNativePlatform();
    setIsNative(native);
    if (native) {
      try {
        if (window.sessionStorage.getItem("sos-splash-played") === "1") {
          setMounted(false);
          return;
        }
        window.sessionStorage.setItem("sos-splash-played", "1");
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

    const updateMotionPreference = () => {
      setReducedMotion(motionPreference.matches);
      if (motionPreference.matches) videoRef.current?.pause();
    };

    const finish = () => {
      if (finished) return;
      finished = true;

      if (motionPreference.matches) {
        setPhase("done");
        setMounted(false);
        return;
      }

      if (isNative) {
        setPhase("done");
        hideTimer = window.setTimeout(() => setMounted(false), 320);
        return;
      }

      // Website: morph loading ring → checkmark, then fly along a smooth curved arc into place.
      setPhase("flying");
      hideTimer = window.setTimeout(() => {
        setPhase("done");
        flyTimer = window.setTimeout(() => setMounted(false), 140);
      }, 680);
    };

    updateMotionPreference();
    motionPreference.addEventListener("change", updateMotionPreference);

    if (isNative) {
      // Short 2.3s splash plays once per cold launch (safety fallback at 3.0s).
      const vid = videoRef.current;
      if (vid && !motionPreference.matches) {
        vid.play().catch(() => {
          fallbackTimer = window.setTimeout(finish, 700);
        });
      }
      fallbackTimer = window.setTimeout(finish, 3000);
      return () => {
        motionPreference.removeEventListener("change", updateMotionPreference);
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
      motionPreference.removeEventListener("change", updateMotionPreference);
      window.removeEventListener("student-os:ready", finish);
      if (flyTimer !== undefined) window.clearTimeout(flyTimer);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
    };
  }, [isAuthPage, hydrated, isNative]);

  if (isAuthPage || !mounted) return null;

  // Before hydration, render a dark solid frame so Android never flashes the web loading pill.
  if (!hydrated) {
    return <div className="startup-branding" aria-hidden="true" />;
  }

  // Native Android: single continuous splash video (no static poster flash, no loop/restart).
  if (isNative) {
    return (
      <div
        className={`startup-branding${phase === "done" ? " is-ready" : ""}`}
        aria-hidden="true"
      >
        <video
          ref={videoRef}
          className="startup-branding__video"
          src="/branding/splash.mp4"
          autoPlay={!reducedMotion}
          loop={false}
          muted
          playsInline
          controls={false}
          disableRemotePlayback
          tabIndex={-1}
          preload={reducedMotion ? "none" : "auto"}
          style={{
            opacity: videoReady ? 1 : 0,
            transition: "opacity 160ms ease",
          }}
          onPlaying={() => setVideoReady(true)}
          onEnded={() => {
            setPhase("done");
            window.setTimeout(() => setMounted(false), 320);
          }}
          onError={() => {
            setPhase("done");
            setMounted(false);
          }}
        />
      </div>
    );
  }

  // Website, PC & Tablet: full-screen Sunset horizon splash (zero blue/purple, responsive).
  return (
    <div
      className={`startup-fly-overlay is-${phase}`}
      aria-hidden="true"
    >
      <div className="startup-fly-edge" />
      <div className="startup-sunset-hero">
        <div className="startup-sunset-icon">
          <img src="/branding/app-icon.png" alt="" />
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

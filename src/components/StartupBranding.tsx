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
  const [isNative] = useState(() => (typeof window !== "undefined" ? Capacitor.isNativePlatform() : false));
  const [mounted, setMounted] = useState(true);
  const [phase, setPhase] = useState<"loading" | "flying" | "done">("loading");
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (isAuthPage) return;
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
        hideTimer = window.setTimeout(() => setMounted(false), 260);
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
    window.addEventListener("student-os:ready", finish, { once: true });

    if (document.documentElement.dataset.studentOsReady === "true") {
      finish();
    } else {
      fallbackTimer = window.setTimeout(finish, isNative ? 4000 : 1800);
    }

    return () => {
      motionPreference.removeEventListener("change", updateMotionPreference);
      window.removeEventListener("student-os:ready", finish);
      if (flyTimer !== undefined) window.clearTimeout(flyTimer);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
    };
  }, [isAuthPage, isNative]);

  if (isAuthPage || !mounted) return null;

  // Native Android keeps its existing splash video.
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
          poster="/branding/splash-poster.png"
          autoPlay={!reducedMotion}
          loop={!reducedMotion}
          muted
          playsInline
          preload={reducedMotion ? "none" : "auto"}
        />
      </div>
    );
  }

  // Website: sleek, zero-video arc-flying loading button → checkmark settling into place.
  return (
    <div
      className={`startup-fly-overlay is-${phase}`}
      aria-hidden="true"
    >
      <div className="startup-fly-edge" />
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
          <b>student<span>OS</span></b>
          <small>{phase === "loading" ? "Loading workspace…" : "Ready"}</small>
        </span>
      </div>
    </div>
  );
}

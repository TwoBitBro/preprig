"use client";

import { useEffect, useRef } from "react";

type TrailPoint = { x: number; y: number; life: number };

/**
 * Desktop-only, theme-matched luminous mouse trail + soft halo.
 * Reads `--craft-accent` / `--accent` dynamically from the active `.app-shell`
 * so all 34 themes automatically get a noticeable matching color.
 * Pauses completely when idle and never runs on touch/mobile/APK or reduced-motion.
 */
export default function ThemeMouseTrail({ themeKey }: { themeKey: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorRef = useRef<string>("#ea580c");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const shell = document.querySelector(".app-shell");
    const target = shell || document.documentElement;
    const readColor = () => {
      const cs = window.getComputedStyle(target);
      const raw =
        cs.getPropertyValue("--craft-accent").trim() ||
        cs.getPropertyValue("--accent").trim() ||
        cs.getPropertyValue("--primary").trim();
      if (raw) colorRef.current = raw;
    };
    readColor();
    const id = window.setTimeout(readColor, 80);
    return () => window.clearTimeout(id);
  }, [themeKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.innerWidth < 901) return;
    if (window.matchMedia?.("(pointer: coarse)").matches) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const resize = () => {
      // Lock to 1x backing resolution for low GPU/CPU cost on desktop.
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w;
      canvas.height = h;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    };
    resize();

    const points: TrailPoint[] = [];
    let pointerX = -200;
    let pointerY = -200;
    let haloX = -200;
    let haloY = -200;
    let visible = false;
    let rafId = 0;

    // Resolve any CSS color string (including oklch/hsl/hex) into an RGB triplet via canvas fillStyle.
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    const probeCtx = probe.getContext("2d");
    let cachedRaw = "";
    let cachedRgb = "234, 88, 12";
    const getRgb = () => {
      const raw = colorRef.current;
      if (raw === cachedRaw) return cachedRgb;
      cachedRaw = raw;
      if (probeCtx) {
        probeCtx.clearRect(0, 0, 1, 1);
        probeCtx.fillStyle = "#ea580c";
        probeCtx.fillStyle = raw;
        probeCtx.fillRect(0, 0, 1, 1);
        const data = probeCtx.getImageData(0, 0, 1, 1).data;
        if (data[3] > 0) {
          cachedRgb = `${data[0]}, ${data[1]}, ${data[2]}`;
        }
      }
      return cachedRgb;
    };

    const startLoop = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(frame);
    };

    const frame = () => {
      rafId = 0;
      ctx.clearRect(0, 0, w, h);

      // Smoothly ease the outer halo toward the real pointer.
      haloX += (pointerX - haloX) * 0.2;
      haloY += (pointerY - haloY) * 0.2;

      const rgb = getRgb();

      // Compact, low-cost soft glowing halo following the cursor.
      if (visible) {
        const grad = ctx.createRadialGradient(haloX, haloY, 0, haloX, haloY, 64);
        grad.addColorStop(0, `rgba(${rgb}, 0.24)`);
        grad.addColorStop(0.45, `rgba(${rgb}, 0.1)`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(haloX, haloY, 64, 0, Math.PI * 2);
        ctx.fill();
      }

      // Fade and draw the shorter, lighter ribbon trail.
      for (let i = points.length - 1; i >= 0; i -= 1) {
        points[i].life -= 0.065;
        if (points[i].life <= 0) points.splice(i, 1);
      }

      if (points.length > 1) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 1; i < points.length; i += 1) {
          const prev = points[i - 1];
          const curr = points[i];
          const alpha = Math.max(0, Math.min(1, curr.life));
          ctx.strokeStyle = `rgba(${rgb}, ${(alpha * 0.56).toFixed(3)})`;
          ctx.lineWidth = Math.max(1, alpha * 4.5);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
      }

      // Crisp luminous bead at the very tip of the trail.
      if (points.length > 0 && visible) {
        const tip = points[points.length - 1];
        ctx.fillStyle = `rgba(${rgb}, 0.8)`;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }

      const movingHalo = Math.abs(pointerX - haloX) > 0.4 || Math.abs(pointerY - haloY) > 0.4;
      if (points.length > 0 || movingHalo) {
        startLoop();
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const x = event.clientX;
      const y = event.clientY;
      if (!visible) {
        haloX = x;
        haloY = y;
      }
      visible = true;
      pointerX = x;
      pointerY = y;

      const last = points[points.length - 1];
      if (!last || Math.hypot(x - last.x, y - last.y) >= 6) {
        points.push({ x, y, life: 1 });
        if (points.length > 12) points.shift();
      }
      startLoop();
    };

    const onLeave = () => {
      visible = false;
      startLoop();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    window.addEventListener("resize", resize);

    return () => {
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("resize", resize);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="sos-mouse-trail"
      aria-hidden="true"
    />
  );
}

"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { isHolidaySeason } from "@/lib/season";

/** No snow where people are working through a task. */
const HIDDEN_ON = ["/admin", "/checkout", "/sign-in", "/sign-up"];

interface Flake { x: number; y: number; r: number; speed: number; drift: number; phase: number; alpha: number }

/** Light falling snow over the page. Never blocks clicks; gentler for reduced-motion users; off after the holiday season. */
export default function Snowfall() {
  const ref = useRef<HTMLCanvasElement>(null);
  const pathname = usePathname();
  const hidden = HIDDEN_ON.some((p) => pathname?.startsWith(p));

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || hidden) return;
    if (!isHolidaySeason()) return;
    // Reduced-motion devices (often Windows with animation effects off) still get snow, just fewer and slower flakes.
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // One soft flake drawn once (white with a faint blue halo so it shows on the light page too), then reused.
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 32;
    const s = sprite.getContext("2d")!;
    const g = s.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,0.95)");
    g.addColorStop(0.55, "rgba(178,198,226,0.75)");
    g.addColorStop(1, "rgba(178,198,226,0)");
    s.fillStyle = g;
    s.fillRect(0, 0, 32, 32);

    let w = 0, h = 0, raf = 0, last = performance.now();
    let flakes: Flake[] = [];
    const make = (anyY: boolean): Flake => ({
      x: Math.random() * w,
      y: anyY ? Math.random() * h : -10,
      r: 1.4 + Math.random() * 2.8,
      speed: (20 + Math.random() * 45) * (calm ? 0.5 : 1),
      drift: (8 + Math.random() * 18) * (calm ? 0.5 : 1),
      phase: Math.random() * Math.PI * 2,
      alpha: 0.55 + Math.random() * 0.45,
    });
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(90, Math.max(30, (w * h) / 16000)) * (calm ? 0.6 : 1));
      flakes = Array.from({ length: count }, () => make(true));
    };
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.phase += dt * 0.8;
        const x = f.x + Math.sin(f.phase) * f.drift;
        if (f.y > h + 10) Object.assign(f, make(false));
        const d = f.r * 4;
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprite, x - d / 2, f.y - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
    };

    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      ctx.clearRect(0, 0, w, h);
    };
  }, [hidden]);

  if (hidden) return null;
  return <canvas ref={ref} aria-hidden="true" className="fixed inset-0 pointer-events-none" style={{ zIndex: 40 }} />;
}

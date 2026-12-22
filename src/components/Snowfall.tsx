"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { isHolidaySeason } from "@/lib/season";

/** No snow where people are working through a task. */
const HIDDEN_ON = ["/admin", "/checkout", "/sign-in", "/sign-up"];

interface Flake { x: number; y: number; r: number; speed: number; drift: number; phase: number; alpha: number; rot: number; spin: number; kind: number }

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

    // Six-armed snow crystals, drawn once in a few designs and reused. White with a thin blue-grey edge so they also
    // show on the light page.
    const SIZE = 96;
    const crystal = (branches: number[][], arm: number, tip: boolean) => {
      const c = document.createElement("canvas");
      c.width = c.height = SIZE;
      const g = c.getContext("2d")!;
      g.translate(SIZE / 2, SIZE / 2);
      g.lineCap = "round";
      const draw = () => {
        for (let k = 0; k < 6; k++) {
          g.save();
          g.rotate((k * Math.PI) / 3);
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(0, -arm);
          for (const [at, len] of branches) {
            g.moveTo(0, -arm * at);
            g.lineTo(-len, -arm * at - len * 0.9);
            g.moveTo(0, -arm * at);
            g.lineTo(len, -arm * at - len * 0.9);
          }
          g.stroke();
          if (tip) { g.beginPath(); g.arc(0, -arm, 2.2, 0, Math.PI * 2); g.fill(); }
          g.restore();
        }
        g.beginPath(); g.arc(0, 0, 3.2, 0, Math.PI * 2); g.fill();
      };
      g.strokeStyle = g.fillStyle = "rgba(120,148,190,0.55)";
      g.lineWidth = 6.5;
      draw();
      g.strokeStyle = g.fillStyle = "rgba(255,255,255,0.98)";
      g.lineWidth = 3.2;
      draw();
      return c;
    };
    const sprites = [
      crystal([[0.45, 10], [0.72, 7]], 40, false),
      crystal([[0.35, 13], [0.6, 10], [0.82, 6]], 41, false),
      crystal([[0.55, 12]], 38, true),
      crystal([[0.3, 7], [0.55, 11], [0.78, 7]], 40, true),
    ];

    let w = 0, h = 0, dpr = 1, raf = 0, last = performance.now();
    let flakes: Flake[] = [];
    const make = (anyY: boolean): Flake => ({
      x: Math.random() * w,
      y: anyY ? Math.random() * h : -30,
      r: (7 + Math.random() * 13) * (w < 640 ? 0.75 : 1),
      speed: (20 + Math.random() * 45) * (calm ? 0.5 : 1),
      drift: (8 + Math.random() * 18) * (calm ? 0.5 : 1),
      phase: Math.random() * Math.PI * 2,
      alpha: 0.7 + Math.random() * 0.3,
      rot: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * (calm ? 0.4 : 1),
      kind: Math.floor(Math.random() * sprites.length),
    });
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(55, Math.max(18, (w * h) / 26000)) * (calm ? 0.6 : 1));
      flakes = Array.from({ length: count }, () => make(true));
    };
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.speed * dt;
        f.phase += dt * 0.8;
        const x = f.x + Math.sin(f.phase) * f.drift;
        f.rot += f.spin * dt;
        if (f.y > h + 30) Object.assign(f, make(false));
        const d = f.r * 2;
        ctx.globalAlpha = f.alpha;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.translate(x, f.y);
        ctx.rotate(f.rot);
        ctx.drawImage(sprites[f.kind], -d / 2, -d / 2, d, d);
      }
      ctx.globalAlpha = 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

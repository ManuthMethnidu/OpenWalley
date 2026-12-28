"use client";

import React, { useEffect, useRef } from "react";
import { useAppState } from "./AppProviders";

/* Lightweight offline flowing monochrome silk wave (ShaderGradient-inspired)
   for Concept 4's hero landing page. Zero WebGL/Three.js bundle cost. */
export function ShaderSilkWave() {
  const ref = useRef<HTMLCanvasElement>(null);
  const { dark } = useAppState();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let w = 0;
    let h = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawRibbon = (t: number, yFrac: number, amp: number, freq: number, phase: number, alpha: number, thick: number) => {
      const baseY = h * yFrac;
      ctx.beginPath();
      ctx.moveTo(0, baseY + Math.sin(phase + t) * amp);
      for (let x = 0; x <= w; x += 24) {
        const nx = x / w;
        const y =
          baseY +
          Math.sin(nx * Math.PI * freq + t + phase) * amp +
          Math.cos(nx * Math.PI * (freq * 0.65) - t * 0.7 + phase) * (amp * 0.45);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, baseY + thick);
      for (let x = w; x >= 0; x -= 24) {
        const nx = x / w;
        const y =
          baseY +
          thick +
          Math.sin(nx * Math.PI * freq + t + phase + 0.55) * (amp * 0.85) +
          Math.cos(nx * Math.PI * 1.4 - t * 0.6) * (amp * 0.35);
        ctx.lineTo(x, y);
      }
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, baseY - amp, w, baseY + thick + amp);
      if (dark) {
        grad.addColorStop(0, `rgba(255,255,255,${alpha * 0.06})`);
        grad.addColorStop(0.42, `rgba(220,220,220,${alpha * 0.16})`);
        grad.addColorStop(0.68, `rgba(255,255,255,${alpha * 0.22})`);
        grad.addColorStop(1, `rgba(200,200,200,${alpha * 0.05})`);
      } else {
        grad.addColorStop(0, `rgba(180,180,180,${alpha * 0.12})`);
        grad.addColorStop(0.4, `rgba(120,120,120,${alpha * 0.22})`);
        grad.addColorStop(0.62, `rgba(255,255,255,${alpha * 0.72})`);
        grad.addColorStop(1, `rgba(160,160,160,${alpha * 0.18})`);
      }
      ctx.fillStyle = grad;
      ctx.fill();
    };

    const render = (ms: number) => {
      const t = reduced ? 0.8 : ms * 0.00038;
      ctx.clearRect(0, 0, w, h);
      drawRibbon(t * 0.9, 0.44, h * 0.12, 2.2, 0.2, 0.95, h * 0.26);
      drawRibbon(t * 1.15, 0.56, h * 0.1, 2.7, 1.4, 0.85, h * 0.22);
      drawRibbon(t * 0.75, 0.5, h * 0.08, 3.1, 2.8, 0.65, h * 0.16);
      if (!reduced) raf = requestAnimationFrame(render);
    };

    resize();
    window.addEventListener("resize", resize);
    raf = requestAnimationFrame(render);
    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(raf);
    };
  }, [dark]);

  return <canvas ref={ref} className="ow-landing-silk" aria-hidden="true" />;
}

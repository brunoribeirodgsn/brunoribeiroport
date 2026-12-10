"use client";

import { useEffect, useRef, useState } from "react";

export const heroEffects = [
  { id: "screen", label: "Tela pontilhada — estilo Askane (padrão)" },
  { id: "halftone", label: "Pontos grandes — halftone reativo" },
  { id: "pixel", label: "Pixel Lens — mosaico com lente nítida" },
  { id: "rgb", label: "Glitch RGB — separação de canais" },
  { id: "spotlight", label: "Spotlight — lanterna colorida" },
  { id: "float", label: "Parallax 3D — profundidade e luz" },
  { id: "none", label: "Sem efeito — imagem limpa" },
] as const;
export type HeroEffect = (typeof heroEffects)[number]["id"];

type Props = { src: string; effect?: string; intensity?: number; accent?: string; className?: string };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hexRgb = (hex: string): [number, number, number] => {
  const m = hex.replace("#", "").trim();
  const s = m.length === 3 ? m.split("").map((c) => c + c).join("") : m;
  const n = parseInt(s, 16);
  return Number.isFinite(n) && s.length === 6 ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [255, 107, 44];
};

/**
 * Canvas hero image with 5 interactive effects.
 * Input: pointer (desktop), touch + scroll (mobile), plus an idle drift so it always moves.
 * Scrolling up/down moves and energizes the effect on every device.
 */
export function HeroFx({ src, effect = "screen", intensity = 1, accent = "#ff6b2c", className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const I = clamp(intensity || 1, 0.4, 2);
    const [ar, ag, ab] = hexRgb(accent);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, dpr = 1, alive = true, visible = true, raf = 0, last = performance.now();
    let img: HTMLImageElement | null = null;
    let base: HTMLCanvasElement | null = null;      // image drawn "cover" at canvas size
    let tainted = false;
    // effect caches
    let lum: Float32Array | null = null, cols = 0, rows = 0, cell = 8;
    let chan: HTMLCanvasElement[] = [];
    let gray: HTMLCanvasElement | null = null;
    let layer: HTMLCanvasElement | null = null;
    let small: HTMLCanvasElement | null = null;
    let frames: HTMLCanvasElement[] = [], clean: HTMLCanvasElement | null = null;
    let cleanData: Uint8ClampedArray | null = null, cleanW = 0, cleanH = 0;
    const lensSize = 180;
    const lensCanvas = document.createElement("canvas");
    lensCanvas.width = lensSize; lensCanvas.height = lensSize;
    const lensCtx = lensCanvas.getContext("2d")!;
    const lensImg = lensCtx.createImageData(lensSize, lensSize);
    let stars: { x: number; y: number; ph: number; sp: number }[] = [];
    const coarse = window.matchMedia("(pointer: coarse)").matches;

    const st = { px: 0.62, py: 0.45, tx: 0.62, ty: 0.45, vx: 0, vy: 0, e: 0, te: 0, t: 0, lastMove: -99999, lastY: window.scrollY, sy: window.scrollY, lens: 1, tLens: 1, inside: false, overNav: false };
    const trail: { x: number; y: number; life: number; vx: number; vy: number }[] = [];
    const ripples: { x: number; y: number; r: number; maxR: number; life: number }[] = [];

    const mk = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

    const prepare = () => {
      if (!img || !W || !H) return;
      base = mk(W * dpr, H * dpr);
      const b = base.getContext("2d")!;
      b.fillStyle = "#000";
      b.fillRect(0, 0, base.width, base.height);
      const wide = W > H * 1.15;
      if (wide) {
        // Desktop full-width canvas: place the subject on the right side so the mouse lens can travel across 100% of the hero
        const zoneW = base.width * 0.56;
        const s = Math.max(zoneW / img.naturalWidth, (base.height * 1.06) / img.naturalHeight);
        const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
        const dx = base.width - dw * 0.94;
        const dy = base.height - dh > 0 ? 0 : (base.height - dh) * 0.12;
        b.drawImage(img, dx, dy, dw, dh);
        // Soft fade on the left edge of the subject so even non-black uploaded images blend seamlessly into the hero
        const fade = b.createLinearGradient(dx, 0, dx + dw * 0.28, 0);
        fade.addColorStop(0, "rgba(0,0,0,1)");
        fade.addColorStop(1, "rgba(0,0,0,0)");
        b.fillStyle = fade;
        b.fillRect(0, 0, dx + dw * 0.28, base.height);
      } else {
        // Mobile portrait or square admin preview
        const targetH = W < 600 ? base.height * 0.66 : base.height;
        const s = Math.max(base.width / img.naturalWidth, targetH / img.naturalHeight);
        const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
        b.drawImage(img, (base.width - dw) / 2, 0, dw, dh);
        if (W < 600) {
          const fade = b.createLinearGradient(0, targetH * 0.55, 0, targetH * 1.05);
          fade.addColorStop(0, "rgba(0,0,0,0)");
          fade.addColorStop(1, "rgba(0,0,0,1)");
          b.fillStyle = fade;
          b.fillRect(0, targetH * 0.55, base.width, base.height);
        }
      }
      tainted = false;
      try {
        if (effect === "screen") {
          const bw = base.width, bh = base.height;
          const cp = Math.max(2, Math.round(2 * dpr));
          const cx = Math.ceil(bw / cp), cy = Math.ceil(bh / cp);
          const sm = mk(cx, cy); const sc = sm.getContext("2d")!;
          sc.drawImage(base, 0, 0, cx, cy);
          const sd = sc.getImageData(0, 0, cx, cy).data;
          const vals = new Float32Array(cx * cy);
          for (let k = 0; k < vals.length; k++) {
            let v = (0.2126 * sd[k * 4] + 0.7152 * sd[k * 4 + 1] + 0.0722 * sd[k * 4 + 2]) / 255;
            v = clamp((v - 0.07) * 1.48, 0, 1); vals[k] = Math.pow(v, 1.32);
          }
          const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
          // Single crisp, steady 1-bit stipple frame (no harsh strobing — smooth life comes from stardust, trail & ripples)
          frames = [0].map((fi) => {
            const c = mk(bw, bh); const cc = c.getContext("2d")!;
            const out = cc.createImageData(bw, bh); const od = out.data;
            for (let j = 0; j < cy; j++) {
              for (let i = 0; i < cx; i++) {
                const v = vals[j * cx + i];
                const n = hash(i + fi * 977, j + fi * 131);
                const on = v > 0.06 ? v > n * 0.96 : n > 0.9965;      // dark area: only sparse specks
                if (!on) continue;
                const br = 0.82 + 0.18 * hash(j + fi * 31, i * 7);
                const rr = 255 * br, gg = 241 * br, bb = 232 * br;
                for (let yy = 0; yy < cp; yy++) {
                  const y = j * cp + yy; if (y >= bh) break;
                  for (let xx = 0; xx < cp; xx++) {
                    const x = i * cp + xx; if (x >= bw) break;
                    const f = (xx === cp - 1 || yy === cp - 1) && cp > 2 ? 0.55 : 1;
                    const o = (y * bw + x) * 4;
                    od[o] = rr * f; od[o + 1] = gg * f; od[o + 2] = bb * f; od[o + 3] = 255;
                  }
                }
              }
            }
            cc.putImageData(out, 0, 0); return c;
          });
          // smooth, high-contrast version shown inside the lens
          const data = b.getImageData(0, 0, bw, bh);
          clean = mk(bw, bh); const clc = clean.getContext("2d")!;
          const co = clc.createImageData(bw, bh);
          for (let i = 0; i < data.data.length; i += 4) {
            let v = (0.2126 * data.data[i] + 0.7152 * data.data[i + 1] + 0.0722 * data.data[i + 2]) / 255;
            v = Math.pow(clamp((v - 0.02) * 1.72, 0, 1), 0.9) * 255;
            co.data[i] = v; co.data[i + 1] = v * 0.985; co.data[i + 2] = v * 0.97; co.data[i + 3] = 255;
          }
          clc.putImageData(co, 0, 0);
          cleanData = co.data; cleanW = bw; cleanH = bh;
          stars = Array.from({ length: 150 }, (_, k) => ({ x: hash(k, 1.3) * W, y: hash(k, 7.1) * H, ph: hash(k, 3.3) * 6.28, sp: 0.6 + hash(k, 9.9) * 2.2 }));
        } else if (effect === "halftone") {
          cell = W < 600 ? 7 : 8;
          cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
          const sm = mk(cols, rows); const sc = sm.getContext("2d")!;
          sc.drawImage(base, 0, 0, cols, rows);
          const d = sc.getImageData(0, 0, cols, rows).data;
          lum = new Float32Array(cols * rows);
          for (let i = 0; i < lum.length; i++) lum[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
        } else if (effect === "rgb") {
          const data = b.getImageData(0, 0, base.width, base.height);
          chan = [0, 1, 2].map((ch) => {
            const c = mk(base!.width, base!.height); const cc = c.getContext("2d")!;
            const out = cc.createImageData(base!.width, base!.height);
            for (let i = 0; i < data.data.length; i += 4) { out.data[i + ch] = data.data[i + ch]; out.data[i + 3] = 255; }
            cc.putImageData(out, 0, 0); return c;
          });
        } else if (effect === "spotlight") {
          const data = b.getImageData(0, 0, base.width, base.height);
          gray = mk(base.width, base.height); const gc = gray.getContext("2d")!;
          const out = gc.createImageData(base.width, base.height);
          for (let i = 0; i < data.data.length; i += 4) {
            const l = (0.2126 * data.data[i] + 0.7152 * data.data[i + 1] + 0.0722 * data.data[i + 2]) * 0.42;
            out.data[i] = out.data[i + 1] = out.data[i + 2] = l; out.data[i + 3] = data.data[i + 3];
          }
          gc.putImageData(out, 0, 0);
          layer = mk(base.width, base.height);
        } else if (effect === "pixel") {
          small = mk(60, 60);
          b.getImageData(0, 0, 1, 1); // taint check not required for drawing, but keeps behaviour consistent
        }
      } catch { tainted = true; }
    };

    const resize = () => {
      const r = host.getBoundingClientRect();
      W = Math.round(r.width); H = Math.round(r.height);
      if (!W || !H) return;
      dpr = Math.min(window.devicePixelRatio || 1, W < 600 ? 1.5 : 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
      prepare();
      if (reduce) frame(0);
    };

    // ---------- renderers (all draw in CSS px; ctx is scaled by dpr) ----------
    const coverDraw = (scale = 1, ox = 0, oy = 0, alpha = 1) => {
      if (!img) return;
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * scale;
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (W - dw) / 2 + ox, (H - dh > 0 ? 0 : (H - dh) * 0.35) + oy - (scale - 1) * dh * 0.1, dw, dh);
      ctx.globalAlpha = 1;
    };

    const rScreen = () => {
      if (!frames.length || !clean) return;
      const sy = clamp(st.sy, 0, 700);
      const ox = (st.px - 0.5) * -14 * I, oy = (st.py - 0.5) * -10 * I - sy * 0.05;
      // 1. Steady, razor-sharp stippled statue (zero harsh flicker)
      ctx.drawImage(frames[0], -10 + ox, -10 + oy, W + 20, H + 20);

      // 2. Soft, slow-breathing ambient stardust
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const a = 0.06 + 0.34 * Math.pow(0.5 + 0.5 * Math.sin(st.t * s.sp * 0.45 + s.ph), 2);
        const sx = (s.x + Math.sin(st.t * 0.14 + s.ph) * 4 + ox * 0.4 + W) % W;
        const sy2 = (s.y + Math.cos(st.t * 0.12 + s.ph) * 4 + oy * 0.4 + H) % H;
        ctx.globalAlpha = a;
        ctx.fillRect(sx, sy2, 1.4, 1.4);
      }
      ctx.globalAlpha = 1;

      // 3. Colored dotted mouse trail + expanding click shockwave rings (uses admin trailColor)
      const step = W < 600 ? 11 : 9;
      if (trail.length || ripples.length) {
        let minX = W, maxX = 0, minY = H, maxY = 0;
        const padT = 175 * I;
        for (let i = 0; i < trail.length; i++) {
          const p = trail[i];
          if (p.x - padT < minX) minX = p.x - padT;
          if (p.x + padT > maxX) maxX = p.x + padT;
          if (p.y - padT < minY) minY = p.y - padT;
          if (p.y + padT > maxY) maxY = p.y + padT;
        }
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          const rr = rp.r + 95;
          if (rp.x - rr < minX) minX = rp.x - rr;
          if (rp.x + rr > maxX) maxX = rp.x + rr;
          if (rp.y - rr < minY) minY = rp.y - rr;
          if (rp.y + rr > maxY) maxY = rp.y + rr;
        }
        const x0 = Math.max(0, Math.floor(minX / step) * step);
        const x1 = Math.min(W, Math.ceil(maxX / step) * step);
        const y0 = Math.max(0, Math.floor(minY / step) * step);
        const y1 = Math.min(H, Math.ceil(maxY / step) * step);

        for (let gy = y0; gy <= y1; gy += step) {
          for (let gx = x0; gx <= x1; gx += step) {
            let energy = 0, dispX = 0, dispY = 0;
            // trail influence
            for (let i = 0; i < trail.length; i++) {
              const p = trail[i];
              const dx = gx - p.x, dy = gy - p.y;
              const d2 = dx * dx + dy * dy;
              const rad = (75 + 75 * p.life) * I;
              if (d2 < rad * rad) {
                const dist = Math.sqrt(d2);
                const w = (1 - dist / rad);
                const f = w * w * p.life * 0.95;
                if (f > energy) energy = f;
                if (dist > 0.1) {
                  dispX += (dx / dist) * f * 10 + p.vx * f * 0.18;
                  dispY += (dy / dist) * f * 10 + p.vy * f * 0.18;
                }
              }
            }
            // click shockwave ripple influence
            for (let i = 0; i < ripples.length; i++) {
              const rp = ripples[i];
              const dx = gx - rp.x, dy = gy - rp.y;
              const dist = Math.hypot(dx, dy);
              const band = 72 * I;
              const diff = Math.abs(dist - rp.r);
              if (diff < band) {
                const w = Math.cos((diff / band) * 1.5708);
                const f = w * w * rp.life * 1.15;
                if (f > energy) energy = f;
                if (dist > 0.1) {
                  dispX += (dx / dist) * f * 16;
                  dispY += (dy / dist) * f * 16;
                }
              }
            }
            if (energy > 0.04) {
              const sz = 1.6 + Math.min(2.2, energy * 1.9);
              ctx.fillStyle = `rgba(${ar},${ag},${ab},${Math.min(0.95, energy)})`;
              ctx.fillRect(gx + dispX, gy + dispY, sz, sz);
            }
          }
        }
      }

      // 4. Askane-style 3D refractive glass sphere (smaller, spherical fisheye distortion + prismatic rim CA)
      const showLens = st.lens;
      if (showLens > 0.01 && cleanData && cleanW > 0 && cleanH > 0) {
        const cx = st.px * W, cy = st.py * H;
        const baseR = clamp(Math.min(W, H) * 0.155, 72, 122) * I;
        const R = baseR * (0.25 + 0.75 * showLens);
        const speed = Math.hypot(st.vx, st.vy);
        const angle = Math.atan2(st.vy, st.vx);
        const stretch = clamp(speed * 0.008, 0, 0.2);
        const sx = 1 + stretch, syScale = 1 / Math.sqrt(sx);

        // Render genuine spherical glass refraction + edge chromatic aberration into lensCanvas
        const out = lensImg.data;
        const half = lensSize * 0.5;
        const invHalf = 1 / half;
        const scaleX = cleanW / (W + 20), scaleY = cleanH / (H + 20);
        const baseCx = (cx - (-10 + ox)) * scaleX;
        const baseCy = (cy - (-10 + oy)) * scaleY;
        const radSrcX = R * scaleX, radSrcY = R * scaleY;

        for (let py = 0; py < lensSize; py++) {
          const ny = (py - half + 0.5) * invHalf;
          const ny2 = ny * ny;
          for (let px = 0; px < lensSize; px++) {
            const nx = (px - half + 0.5) * invHalf;
            const r2 = nx * nx + ny2;
            const o = (py * lensSize + px) * 4;
            if (r2 > 1) {
              out[o + 3] = 0;
              continue;
            }
            // Spherical glass lens distortion: sharp magnified center, curved fisheye bend near rim
            const r4 = r2 * r2;
            const k = 0.72 + 0.58 * r4;
            // Prismatic chromatic aberration only along curved outer edges
            const ca = r2 * Math.sqrt(r2) * 0.16 * I;
            const kR = k * (1 + ca), kG = k, kB = k * (1 - ca);

            const sample = (kf: number, ch: number) => {
              const sxp = Math.round(baseCx + nx * radSrcX * kf);
              const syp = Math.round(baseCy + ny * radSrcY * kf);
              if (sxp < 0 || sxp >= cleanW || syp < 0 || syp >= cleanH) return 10;
              return cleanData![(syp * cleanW + sxp) * 4 + ch];
            };

            const edgeShade = 1 - 0.34 * r4;
            const spec = Math.max(0, 1 - ((nx + 0.34) * (nx + 0.34) + (ny + 0.34) * (ny + 0.34)) * 3.8);
            const gloss = spec * spec * 44;

            out[o] = clamp(sample(kR, 0) * edgeShade + gloss, 0, 255);
            out[o + 1] = clamp(sample(kG, 1) * edgeShade + gloss, 0, 255);
            out[o + 2] = clamp(sample(kB, 2) * edgeShade + gloss, 0, 255);
            out[o + 3] = Math.round(255 * showLens);
          }
        }
        lensCtx.putImageData(lensImg, 0, 0);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.scale(sx, syScale);
        ctx.rotate(-angle);
        ctx.translate(-cx, -cy);

        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();

        ctx.drawImage(lensCanvas, cx - R, cy - R, R * 2, R * 2);

        // Curved horizontal equatorial scanner line (like 3D sphere wireframe in reference)
        ctx.strokeStyle = `rgba(${ar},${ag},${ab},${0.78 * showLens})`;
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(cx - R, cy - R * 0.04);
        ctx.quadraticCurveTo(cx, cy + R * 0.05, cx + R, cy - R * 0.04);
        ctx.stroke();

        // Curved sweeping meridian arc (top to left equator, matching reference)
        ctx.beginPath();
        ctx.moveTo(cx - R * 0.14, cy - R);
        ctx.quadraticCurveTo(cx - R * 0.06, cy - R * 0.16, cx - R, cy - R * 0.04);
        ctx.stroke();

        // Glowing bottom polar ring with subtle chromatic halo
        const ey = cy + R * 0.84, erx = R * 0.34, ery = R * 0.11;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = `rgba(${ar},${ag},${ab},${0.32 * showLens})`;
        ctx.beginPath(); ctx.ellipse(cx, ey, erx + 1.5, ery + 1, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = `rgba(${ar},${ag},${ab},${0.85 * showLens})`;
        ctx.beginPath(); ctx.ellipse(cx, ey, erx, ery, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        ctx.restore();

        // Crisp gradient lens rim
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.scale(sx, syScale);
        ctx.rotate(-angle);
        ctx.translate(-cx, -cy);
        const rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
        rim.addColorStop(0, "rgba(255, 255, 255, 0.35)");
        rim.addColorStop(0.55, `rgba(${ar},${ag},${ab},0.8)`);
        rim.addColorStop(1, `rgba(${ar},${ag},${ab},0.95)`);
        ctx.strokeStyle = rim;
        ctx.globalAlpha = showLens;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    };

    const rHalftone = () => {
      if (!lum) return;
      const R = 0.2 * Math.max(W, H) * (0.6 + 0.9 * st.e) * I;
      const R2 = R * R;
      const px = st.px * W, py = st.py * H;
      const cream = new Path2D(), hot = new Path2D();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const l = lum[r * cols + c];
          if (l < 0.05) continue;
          const cx = (c + 0.5) * cell, cy = (r + 0.5) * cell;
          const dx = cx - px, dy = cy - py;
          const infl = Math.exp(-(dx * dx + dy * dy) / R2);
          const wave = (Math.sin(c * 0.33 + r * 0.21 - st.t * 2.2) * 0.5 + 0.5) * st.e * 0.4;
          const rad = cell * 0.52 * Math.min(1.2, Math.pow(l, 0.8) * (0.8 + infl * 0.55 * I + wave));
          if (rad < 0.35) continue;
          const path = infl > 0.42 ? hot : cream;
          path.moveTo(cx + rad, cy); path.arc(cx, cy, rad, 0, 6.2832);
        }
      }
      ctx.fillStyle = "#efece6"; ctx.fill(cream);
      ctx.fillStyle = accent; ctx.fill(hot);
    };

    const rPixel = () => {
      if (!base || !small) return;
      const res = Math.round(lerp(64, 22, clamp(st.e * 1.3, 0, 1)));
      small.width = res; small.height = Math.max(1, Math.round((res * H) / W));
      small.getContext("2d")!.drawImage(base, 0, 0, small.width, small.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, W, H);
      ctx.imageSmoothingEnabled = true;
      const R = (0.17 + 0.12 * (1 - st.e)) * Math.min(W, Math.max(H, W * 0.7)) * I;
      ctx.save(); ctx.beginPath(); ctx.arc(st.px * W, st.py * H, R, 0, 6.2832); ctx.clip();
      ctx.drawImage(base, 0, 0, W, H); ctx.restore();
      ctx.strokeStyle = accent; ctx.globalAlpha = 0.7; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(st.px * W, st.py * H, R, 0, 6.2832); ctx.stroke(); ctx.globalAlpha = 1;
    };

    const rRgb = () => {
      if (!base || chan.length < 3) return;
      const k = ((st.px - 0.5) * 26 + Math.sin(st.t * 1.4) * 4) * I + st.e * 30 * I;
      const ky = (st.py - 0.5) * 10 * I;
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(chan[0], -k, -ky, W, H);
      ctx.drawImage(chan[1], 0, 0, W, H);
      ctx.drawImage(chan[2], k, ky, W, H);
      ctx.globalCompositeOperation = "source-over";
      if (st.e > 0.18) {
        const n = 2 + Math.round(st.e * 5 * I);
        for (let i = 0; i < n; i++) {
          const sy = Math.random() * H, sh = 6 + Math.random() * H * 0.06 * I;
          const off = (Math.random() - 0.5) * 70 * st.e * I;
          ctx.drawImage(base, 0, sy * dpr, base.width, sh * dpr, off, sy, W, sh);
        }
      }
    };

    const rSpot = () => {
      if (!base || !gray || !layer) return;
      ctx.drawImage(gray, 0, 0, W, H);
      const lc = layer.getContext("2d")!;
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.globalCompositeOperation = "source-over"; lc.clearRect(0, 0, layer.width, layer.height);
      lc.drawImage(base, 0, 0);
      lc.globalCompositeOperation = "destination-in";
      const R = (0.2 + 0.14 * st.e) * Math.max(W, H * 0.8) * I * dpr;
      const g = lc.createRadialGradient(st.px * layer.width, st.py * layer.height, R * 0.08, st.px * layer.width, st.py * layer.height, R);
      g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.55, "rgba(0,0,0,.75)"); g.addColorStop(1, "rgba(0,0,0,0)");
      lc.fillStyle = g; lc.fillRect(0, 0, layer.width, layer.height);
      ctx.drawImage(layer, 0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      const g2 = ctx.createRadialGradient(st.px * W, st.py * H, 0, st.px * W, st.py * H, R / dpr * 0.8);
      g2.addColorStop(0, accent + "40"); g2.addColorStop(1, accent + "00");
      ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    };

    const rFloat = () => {
      if (!img) return;
      const sy = clamp(st.sy / Math.max(H, 600), 0, 1.4);
      const ox = (st.px - 0.5) * -46 * I, oy = (st.py - 0.5) * -34 * I - sy * 70;
      ctx.save();
      ctx.translate(W / 2, H / 2); ctx.rotate((st.px - 0.5) * 0.035 * I); ctx.translate(-W / 2, -H / 2);
      ctx.globalCompositeOperation = "lighter";
      coverDraw(1.2, -ox * 1.6, -oy * 1.6, 0.16);                // depth halo
      ctx.globalCompositeOperation = "source-over";
      coverDraw(1.1 + st.e * 0.03, ox, oy, 1);                  // main layer
      ctx.restore();
      ctx.globalCompositeOperation = "soft-light";
      const g = ctx.createRadialGradient(st.px * W, st.py * H, 0, st.px * W, st.py * H, Math.max(W, H) * 0.55);
      g.addColorStop(0, "rgba(255,255,255,.75)"); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "source-over";
    };

    const frame = (dt: number) => {
      st.t += dt;
      const sinceMove = performance.now() - st.lastMove;
      const phase = st.sy / Math.max(H, 600);
      if (sinceMove > 1800) {            // idle / touch-scroll drift: scrolling moves the effect up & down
        st.tx = 0.55 + 0.28 * Math.cos(phase * 2.4 + st.t * 0.35);
        st.ty = 0.5 + 0.34 * Math.sin(phase * 3.2 + st.t * 0.45);
      }
      const prevPx = st.px, prevPy = st.py;
      st.px += (st.tx - st.px) * 0.1; st.py += (st.ty - st.py) * 0.1;
      const nvx = (st.px - prevPx) * W, nvy = (st.py - prevPy) * H;
      st.vx += (nvx - st.vx) * 0.22; st.vy += (nvy - st.vy) * 0.22;
      st.e += (st.te - st.e) * 0.14; st.te *= 0.93;
      // Add smooth trail point when moving
      const moveSpd = Math.hypot(nvx, nvy);
      if (!st.overNav && moveSpd > 1.2 && W > 0 && H > 0) {
        trail.push({ x: st.px * W, y: st.py * H, life: 1, vx: st.vx, vy: st.vy });
        if (trail.length > 26) trail.shift();
      }
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].life -= dt * 1.45;
        if (trail[i].life <= 0) trail.splice(i, 1);
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * (420 + 180 * I);
        rp.life = Math.max(0, 1 - rp.r / rp.maxR);
        if (rp.life <= 0) ripples.splice(i, 1);
      }
      // Hide lens when hovering the top menu; show over hero, during scroll/touch, or gently drifting when idle
      st.tLens = st.overNav ? 0 : (st.inside || coarse || sinceMove > 1800 || st.e > 0.05 ? 1 : 0);
      st.lens += (st.tLens - st.lens) * 0.16;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!img) return;
      if (tainted || effect === "none") { coverDraw(1.04, (st.px - 0.5) * -14, -clamp(st.sy, 0, 600) * 0.06); return; }
      switch (effect) {
        case "screen": rScreen(); break;
        case "halftone": rHalftone(); break;
        case "pixel": rPixel(); break;
        case "rgb": rRgb(); break;
        case "spotlight": rSpot(); break;
        case "float": rFloat(); break;
        default: coverDraw();
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!alive || !visible || !img) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      frame(dt);
    };

    // ---------- input ----------
    const rel = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      const nx = (cx - r.left) / r.width, ny = (cy - r.top) / r.height;
      st.inside = nx >= -0.05 && nx <= 1.05 && ny >= -0.05 && ny <= 1.05;
      st.tx = clamp(nx, -0.1, 1.1); st.ty = clamp(ny, -0.1, 1.1);
      st.lastMove = performance.now();
    };
    let lx = 0, ly = 0;
    const onPointer = (e: PointerEvent) => {
      st.overNav = !!(e.target as HTMLElement | null)?.closest("header");
      rel(e.clientX, e.clientY);
      if (!st.overNav) st.te = Math.min(1, st.te + Math.hypot(e.clientX - lx, e.clientY - ly) * 0.012);
      lx = e.clientX; ly = e.clientY;
    };
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0]; if (!t) return;
      rel(t.clientX, t.clientY);
      st.te = Math.min(1, st.te + Math.hypot(t.clientX - lx, t.clientY - ly) * 0.02); lx = t.clientX; ly = t.clientY;
    };
    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.closest("a, button, input, select, textarea, header")) return;
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (x >= 0 && x <= r.width && y >= 0 && y <= r.height) {
        ripples.push({ x, y, r: 24, maxR: Math.max(W, H) * 0.58, life: 1 });
        if (ripples.length > 5) ripples.shift();
        st.te = 1;
      }
    };
    const onScroll = () => {
      const y = window.scrollY; const d = Math.abs(y - st.lastY);
      st.te = Math.min(1, st.te + d * 0.02); st.lastY = y; st.sy = y;
    };

    const ro = new ResizeObserver(resize); ro.observe(host);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 }); io.observe(host);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    const image = new Image();
    image.crossOrigin = "anonymous"; image.decoding = "async";
    image.onload = () => { img = image; resize(); setReady(true); if (!reduce) raf = requestAnimationFrame(loop); else frame(0); };
    image.onerror = () => { // retry without CORS so at least the plain image shows
      const plain = new Image(); plain.onload = () => { img = plain; tainted = true; resize(); setReady(true); if (!reduce) raf = requestAnimationFrame(loop); else frame(0); }; plain.src = src;
    };
    image.src = src;

    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener("pointermove", onPointer); window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchstart", onTouch); window.removeEventListener("scroll", onScroll);
    };
  }, [src, effect, intensity, accent]);

  return <canvas ref={canvasRef} className={`herofx ${ready ? "ready" : ""} ${className}`} aria-hidden />;
}
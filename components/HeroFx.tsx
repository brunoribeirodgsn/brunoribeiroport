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
    let stars: { x: number; y: number; ph: number; sp: number }[] = [];
    const coarse = window.matchMedia("(pointer: coarse)").matches;

    const st = { px: 0.62, py: 0.45, tx: 0.62, ty: 0.45, e: 0, te: 0, t: 0, lastMove: -99999, lastY: window.scrollY, sy: window.scrollY, lens: 1, tLens: 1, inside: false };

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
          // 3 different 1-bit dither "takes" of the same picture; cycling them makes the dots boil/shimmer.
          frames = [0, 1, 2].map((fi) => {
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
      // 1. Living dithered statue: cycle between the 3 stipple takes (~7 fps) so dots breathe & shimmer
      const fi = reduce ? 0 : Math.floor(st.t * (6.5 + st.e * 8)) % frames.length;
      ctx.drawImage(frames[fi], -10 + ox, -10 + oy, W + 20, H + 20);

      // 2. Living ambient stardust / twinkling particles
      ctx.fillStyle = "#ffffff";
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const a = 0.12 + 0.72 * Math.pow(0.5 + 0.5 * Math.sin(st.t * s.sp + s.ph), 3);
        const sx = (s.x + Math.sin(st.t * 0.25 + s.ph) * 6 + ox * 0.5 + W) % W;
        const sy2 = (s.y + Math.cos(st.t * 0.2 + s.ph) * 6 + oy * 0.5 + H) % H;
        ctx.globalAlpha = a;
        ctx.fillRect(sx, sy2, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;

      // 3. Askane-style circular optical scanner lens revealing smooth statue + chromatic edge + crosshair
      const showLens = st.lens;
      if (showLens > 0.01) {
        const cx = st.px * W, cy = st.py * H;
        const baseR = clamp(Math.min(W, H) * 0.24, 95, 175) * I;
        const R = baseR * (0.35 + 0.65 * showLens);
        const zoom = 1.12;

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();

        // dark lens interior
        ctx.fillStyle = "#080808";
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

        // magnified smooth statue centered on cursor
        const dw = (W + 20) * zoom, dh = (H + 20) * zoom;
        const dx = cx - (cx - (-10 + ox)) * zoom;
        const dy = cy - (cy - (-10 + oy)) * zoom;

        // subtle chromatic aberration (RGB fringe) on the lens edges
        ctx.globalAlpha = 0.96 * showLens;
        ctx.drawImage(clean, dx, dy, dw, dh);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.22 * showLens;
        ctx.filter = "sepia(1) saturate(6) hue-rotate(-40deg)";
        ctx.drawImage(clean, dx - 3.5 * I, dy - 1.5 * I, dw, dh);
        ctx.filter = "sepia(1) saturate(6) hue-rotate(155deg)";
        ctx.drawImage(clean, dx + 3.5 * I, dy + 1.5 * I, dw, dh);
        ctx.filter = "none";
        ctx.globalCompositeOperation = "source-over";

        // subtle glass vignette + top-left specular sheen
        const vig = ctx.createRadialGradient(cx - R * 0.28, cy - R * 0.28, R * 0.1, cx, cy, R);
        vig.addColorStop(0, "rgba(255,255,255,0.09)");
        vig.addColorStop(0.65, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(0,0,0,0.48)");
        ctx.fillStyle = vig;
        ctx.globalAlpha = showLens;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

        // horizontal solid orange-red scanner line
        ctx.strokeStyle = "rgba(255, 102, 54, 0.85)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - R * 0.9, cy);
        ctx.lineTo(cx + R * 0.9, cy);
        ctx.stroke();

        // vertical dashed orange-red scanner arc/line
        ctx.save();
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = "rgba(255, 102, 54, 0.85)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + R * 0.14, cy - R * 0.95);
        ctx.quadraticCurveTo(cx + R * 0.04, cy, cx + R * 0.22, cy + R * 0.95);
        ctx.stroke();
        ctx.restore();

        // bottom glowing 3D scan ring with slight RGB halo
        const ey = cy + R * 0.72, erx = R * 0.56, ery = R * 0.16;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = "rgba(0, 220, 180, 0.35)";
        ctx.beginPath(); ctx.ellipse(cx - 2, ey + 1, erx, ery, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(255, 92, 42, 0.75)";
        ctx.beginPath(); ctx.ellipse(cx, ey, erx, ery, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();

        ctx.restore();

        // crisp gradient lens rim
        const rim = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
        rim.addColorStop(0, "rgba(255, 255, 255, 0.45)");
        rim.addColorStop(0.5, "rgba(255, 107, 44, 0.85)");
        rim.addColorStop(1, "rgba(255, 61, 127, 0.9)");
        ctx.strokeStyle = rim;
        ctx.globalAlpha = showLens;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.stroke();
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
      st.px += (st.tx - st.px) * 0.1; st.py += (st.ty - st.py) * 0.1;
      st.e += (st.te - st.e) * 0.14; st.te *= 0.93;
      // Show lens when hovering the statue, during scroll/touch, or gently drifting when idle
      st.tLens = st.inside || coarse || sinceMove > 1800 || st.e > 0.05 ? 1 : 0;
      st.lens += (st.tLens - st.lens) * 0.14;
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
      rel(e.clientX, e.clientY);
      st.te = Math.min(1, st.te + Math.hypot(e.clientX - lx, e.clientY - ly) * 0.012); lx = e.clientX; ly = e.clientY;
    };
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0]; if (!t) return;
      rel(t.clientX, t.clientY);
      st.te = Math.min(1, st.te + Math.hypot(t.clientX - lx, t.clientY - ly) * 0.02); lx = t.clientX; ly = t.clientY;
    };
    const onScroll = () => {
      const y = window.scrollY; const d = Math.abs(y - st.lastY);
      st.te = Math.min(1, st.te + d * 0.02); st.lastY = y; st.sy = y;
    };

    const ro = new ResizeObserver(resize); ro.observe(host);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 }); io.observe(host);
    window.addEventListener("pointermove", onPointer, { passive: true });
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
      window.removeEventListener("pointermove", onPointer); window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchstart", onTouch); window.removeEventListener("scroll", onScroll);
    };
  }, [src, effect, intensity, accent]);

  return <canvas ref={canvasRef} className={`herofx ${ready ? "ready" : ""} ${className}`} aria-hidden />;
}
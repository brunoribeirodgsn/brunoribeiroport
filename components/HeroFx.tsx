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

const companionRgb01 = (rgb: [number, number, number]): [number, number, number] => {
  const r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  // Shift hue toward pink/magenta for orange (matches Askane's #FF6A1A -> #FF3D7F) and gives a rich gradient for any admin color
  const h2 = (h - 34 / 360 + 1) % 1;
  const s2 = Math.min(1, Math.max(0.75, s));
  const l2 = clamp(l, 0.48, 0.64);
  const q = l2 < 0.5 ? l2 * (1 + s2) : l2 + s2 - l2 * s2;
  const p = 2 * l2 - q;
  const hue2rgb = (t: number) => {
    const tt = (t + 1) % 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [hue2rgb(h2 + 1 / 3), hue2rgb(h2), hue2rgb(h2 - 1 / 3)];
};

const drawSubjectOn = (b: CanvasRenderingContext2D, img: HTMLImageElement, bw: number, bh: number, wide: boolean, isMobile: boolean) => {
  b.fillStyle = "#000";
  b.fillRect(0, 0, bw, bh);
  if (wide) {
    const zoneW = bw * 0.56;
    const s = Math.max(zoneW / img.naturalWidth, (bh * 1.06) / img.naturalHeight);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    const dx = bw - dw * 0.94;
    const dy = bh - dh > 0 ? 0 : (bh - dh) * 0.12;
    b.imageSmoothingQuality = "high";
    b.drawImage(img, dx, dy, dw, dh);
    const fade = b.createLinearGradient(dx, 0, dx + dw * 0.28, 0);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    b.fillStyle = fade;
    b.fillRect(0, 0, dx + dw * 0.28, bh);
  } else {
    const targetH = isMobile ? bh * 0.68 : bh;
    const s = Math.max(bw / img.naturalWidth, targetH / img.naturalHeight);
    const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
    b.imageSmoothingQuality = "high";
    b.drawImage(img, (bw - dw) / 2, 0, dw, dh);
    if (isMobile) {
      const fade = b.createLinearGradient(0, targetH * 0.52, 0, targetH * 1.04);
      fade.addColorStop(0, "rgba(0,0,0,0)");
      fade.addColorStop(1, "rgba(0,0,0,1)");
      b.fillStyle = fade;
      b.fillRect(0, targetH * 0.52, bw, bh);
    }
  }
};

// ---------------- WebGL2 Askane particle + refractive glass sphere ----------------
const PARTICLE_VS = `#version 300 es
precision highp float;
in vec2 a_pos;
in float a_lum;
in float a_seed;
in float a_kind;

uniform vec2 u_res;
uniform float u_dpr, u_time, u_intro, u_scroll, u_gb, u_gg;
uniform sampler2D u_field;
uniform vec3 u_shock;
uniform vec3 u_c1, u_c2, u_ink;
uniform vec2 u_focus;

out vec4 v_col;

float h(float n){ return fract(sin(n*127.1+311.7)*43758.5453); }

void main(){
  float s = a_seed, t = u_time;
  bool bust = a_kind > 0.5;

  vec2 p = a_pos;
  // Gentle living float
  p += vec2(sin(t*0.55+s*41.0), cos(t*0.47+s*29.0)) * (bust ? 0.3 : 0.8);

  // Fluid trail displacement + heat
  vec4 f = texture(u_field, clamp(p/u_res, 0.0, 1.0));
  vec2 vel = (f.rg * 2.0 - 1.0) * 42.0;
  float heat = f.b;
  p += vel * (bust ? 0.22 : 1.0);

  // Click shockwave ring
  float age = t - u_shock.z;
  if(age > 0.0 && age < 1.8){
    vec2 d = p - u_shock.xy;
    float L = length(d) + 0.001;
    float R = age * 720.0;
    float w = exp(-pow((L - R)/40.0, 2.0)) * (1.0 - age/1.8);
    p += (d / L) * w * (bust ? 7.0 : 24.0);
    heat = max(heat, w * 0.9);
  }

  // Intro scatter-to-assemble animation (Askane signature entrance)
  float alphaK = 1.0;
  float k = clamp(u_intro * 1.7 - h(s*3.1)*0.7, 0.0, 1.0);
  k = 1.0 - pow(1.0 - k, 3.0);
  vec2 from = a_pos + (vec2(h(s*5.3), h(s*7.7)) - 0.5) * vec2(1700.0, 1200.0) * (bust ? 1.0 : 0.35);
  p = mix(from, p, k);
  alphaK *= k;

  // Scroll scatter dissolution
  if(u_scroll > 0.0){
    float r = h(s*9.1);
    p += vec2(0.45, -1.0) * pow(u_scroll, 1.3) * (150.0 + 1100.0*r)
       + vec2(sin(s*80.0+t), cos(s*60.0+t)) * 30.0 * u_scroll;
    alphaK *= 1.0 - smoothstep(0.15, 0.95, u_scroll * (0.55 + r));
  }

  float tw = 0.72 + 0.28 * sin(t * (0.5 + 2.6 * h(s*2.3)) + s * 44.0);
  float spark = pow(max(0.0, sin(t*0.31 + s*97.0)), 80.0);
  vec3 grad = mix(u_c1, u_c2, clamp(p.x / u_res.x, 0.0, 1.0));

  vec3 col;
  float a, size;
  if(bust){
    float l = a_lum;
    size = u_gb * (0.3 + 0.7 * l);
    a = (0.22 + 0.78 * pow(l, 0.85)) * (0.84 + 0.16 * tw);
    col = mix(u_ink, grad, clamp(heat * 0.65, 0.0, 1.0));
    float sw = sin((a_pos.x * 0.6 - a_pos.y) * 0.0042 - t * 0.8);
    a *= 1.0 + 0.35 * smoothstep(0.9, 1.0, sw);
  } else {
    size = u_gg * (0.24 + 0.12 * h(s*4.4)) + heat * 1.4;
    a = (0.09 + 0.09 * tw + 0.6 * spark) + heat * 0.85;
    col = mix(vec3(1.0), grad, clamp(heat * 1.4, 0.0, 1.0));
    float m = mod(t, 9.0);
    float L = length(a_pos - u_focus);
    a += 0.22 * exp(-pow((L - m * 260.0) / 28.0, 2.0)) * (1.0 - m / 9.0);
  }

  a *= alphaK;
  gl_PointSize = max(1.0, size * u_dpr);
  gl_Position = vec4(p.x / u_res.x * 2.0 - 1.0, 1.0 - p.y / u_res.y * 2.0, 0.0, 1.0);
  v_col = vec4(col * a, a);
}`;

const PARTICLE_FS = `#version 300 es
precision mediump float;
in vec4 v_col;
out vec4 o;
void main(){
  if(v_col.a < 0.002) discard;
  o = v_col;
}`;

const LENS_VS = `#version 300 es
in vec2 a_p;
void main(){ gl_Position = vec4(a_p, 0.0, 1.0); }`;

const LENS_FS = `#version 300 es
precision highp float;
uniform vec2 u_res;
uniform float u_dpr, u_time, u_mag;
uniform sampler2D u_sharp;
uniform vec4 u_lens;
uniform vec2 u_vel;
uniform vec3 u_c1, u_c2;
out vec4 o;

vec3 samp(vec2 px){ return texture(u_sharp, clamp(px / u_res, 0.0, 1.0)).rgb; }

void main(){
  if(u_lens.w < 0.01){ o = vec4(0.0); return; }
  vec2 fc = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  vec2 c = u_lens.xy, q = fc - c;

  float sp = length(u_vel);
  vec2 dir = sp > 0.01 ? u_vel / sp : vec2(1.0, 0.0);
  float st = clamp(sp / u_dpr * 0.0044, 0.0, 0.12);
  float al = dot(q, dir) / (1.0 + st);
  float pe = (q.x * dir.y - q.y * dir.x) / (1.0 - st * 0.55);
  vec2 ql = dir * al + vec2(dir.y, -dir.x) * pe;

  float R = u_lens.z * u_lens.w;
  float d = length(ql) - R;

  if(d > 0.0){
    float d2 = length(ql - vec2(0.0, 10.0 * u_dpr * u_lens.w)) - R;
    float sh = 0.5 * exp(-max(d2, 0.0) / (14.0 * u_dpr)) * smoothstep(0.0, 2.0 * u_dpr, d);
    o = vec4(0.0, 0.0, 0.0, sh * u_lens.w);
    return;
  }

  float e = clamp(1.0 + d / (R * 0.45), 0.0, 1.0);
  vec2 n = normalize(ql + 1e-4);
  vec2 off = ql / u_mag - n * pow(e, 3.2) * R * 0.2;
  float ca = 0.016 * e * e + 0.004;

  vec3 col = vec3(
    samp(c + off * (1.0 + ca)).r,
    samp(c + off).g,
    samp(c + off * (1.0 - ca)).b
  );

  col += vec3(0.025);
  col *= 1.0 - 0.28 * smoothstep(0.55, 1.0, e) * smoothstep(-0.3, 0.9, ql.y / R);
  col += smoothstep(0.62, 1.0, e) * 0.16 * smoothstep(0.4, -0.9, ql.y / R);

  vec2 s1 = vec2(-0.42, -0.5) * R;
  col += exp(-dot(ql - s1, ql - s1) / (0.035 * R * R)) * 0.32;
  vec2 s2 = vec2(0.5, 0.52) * R;
  col += exp(-dot(ql - s2, ql - s2) / (0.02 * R * R)) * 0.10;

  float ang = atan(ql.y, ql.x);
  float ring = 1.0 - smoothstep(1.0 * u_dpr, 2.6 * u_dpr, -d);
  vec3 g = mix(u_c1, u_c2, 0.5 + 0.5 * sin(ang + u_time * 0.9));
  float wg = 0.35 + 0.65 * smoothstep(-0.2, 1.0, cos(ang - 0.8));
  col = mix(col, g, ring * wg * 0.95);
  col = mix(col, vec3(1.0), ring * 0.55 * smoothstep(0.2, 1.0, cos(ang + 2.3)));

  float aa = smoothstep(0.0, -1.3 * u_dpr, d) * u_lens.w;
  o = vec4(col * aa, aa);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) throw new Error("shader");
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "compile");
  return s;
}

function createProgram(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  const u: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(p, i);
    if (info) u[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}

/**
 * Interactive hero canvas:
 * - "screen": Authentic Askane-style WebGL2 particle matrix with scatter-to-assemble intro,
 *   living grid dots, fluid velocity+heat trail, click shockwave, scroll dissolution, and 3D glass lens.
 * - "halftone" | "pixel" | "rgb" | "spotlight" | "float" | "none": 2D canvas effects selectable in admin.
 */
export function HeroFx({ src, effect = "screen", intensity = 1, accent = "#ff6b2c", className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  // ---------------- WebGL2 Askane Screen Effect ----------------
  useEffect(() => {
    if (effect !== "screen") return;
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;

    const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false, alpha: true });
    if (!gl) return;

    const I = clamp(intensity || 1, 0.4, 2);
    const rgb = hexRgb(accent);
    const c1: [number, number, number] = [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];
    const c2 = companionRgb01(rgb);
    const ink: [number, number, number] = [243 / 255, 237 / 255, 231 / 255];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;

    let P: ReturnType<typeof createProgram>;
    let Lp: ReturnType<typeof createProgram>;
    try {
      P = createProgram(gl, PARTICLE_VS, PARTICLE_FS);
      Lp = createProgram(gl, LENS_VS, LENS_FS);
    } catch {
      return;
    }

    const vbo = gl.createBuffer();
    const tri = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, tri);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const texF = gl.createTexture();
    const texS = gl.createTexture();

    let alive = true, visible = true, raf = 0;
    let img: HTMLImageElement | null = null;
    let W = 0, H = 0, dpr = 1, nPts = 0, gg = 6.5, gb = 2.4;
    let FW = 160, FH = 90;
    let fvx = new Float32Array(1), fvy = new Float32Array(1), fh = new Float32Array(1), tmp = new Float32Array(1);
    let fbuf = new Uint8Array(4);
    let focus: [number, number] = [0, 0];

    const t0 = performance.now();
    let introT0: number | null = null;
    let lastMove = -1e9;
    let inside = false, overNav = false;
    let ptr: { x: number; y: number; dx: number; dy: number } | null = null;
    let shock: [number, number, number] = [-1e4, -1e4, -100];
    const lens = { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, s: 0, sv: 0 };
    let lastScrollY = window.scrollY;

    const build = () => {
      if (!img) return;
      const r = host.getBoundingClientRect();
      W = Math.max(240, Math.round(r.width));
      H = Math.max(200, Math.round(r.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";

      const isMobile = W < 760;
      const wide = W > H * 1.15;

      // Sample luminance at 1x CSS resolution
      const d = document.createElement("canvas");
      d.width = Math.ceil(W);
      d.height = Math.ceil(H);
      const dc = d.getContext("2d")!;
      drawSubjectOn(dc, img, d.width, d.height, wide, isMobile);

      let data: Uint8ClampedArray;
      try {
        data = dc.getImageData(0, 0, d.width, d.height).data;
      } catch {
        return;
      }
      const dw = d.width, dh = d.height;
      const sampleLum = (x: number, y: number) => {
        const ix = clamp(x | 0, 0, dw - 1);
        const iy = clamp(y | 0, 0, dh - 1);
        const o = 4 * (iy * dw + ix);
        const raw = (0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]) / 255;
        return clamp((raw - 0.03) * 1.25, 0, 1);
      };

      // Deterministic PRNG (same LCG as Askane)
      let seed = 7;
      const rand = () => {
        seed = (1664525 * seed + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      const pts: number[] = [];
      gg = 6.5 * (isMobile ? 1.25 : 1);
      gb = 2.4 * (isMobile ? 1.35 : 1);

      // Background grid dots
      for (let y = gg / 2; y < H; y += gg) {
        for (let x = gg / 2; x < W; x += gg) {
          if (sampleLum(x, y) <= 0.07) {
            pts.push(x, y, 0, rand(), 0);
          }
        }
      }
      // Bust stipple grid dots
      for (let y = gb / 2; y < H; y += gb) {
        for (let x = gb / 2; x < W; x += gb) {
          const l = sampleLum(x, y);
          if (l > 0.07) {
            pts.push(x, y, l, rand(), 1);
          }
        }
      }

      nPts = pts.length / 5;
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);

      // High-res sharp texture for inside the 3D refractive glass sphere (NO guide lines)
      const sharp = document.createElement("canvas");
      sharp.width = canvas.width;
      sharp.height = canvas.height;
      const sc = sharp.getContext("2d")!;
      drawSubjectOn(sc, img, sharp.width, sharp.height, wide, isMobile);
      sc.globalCompositeOperation = "multiply";
      sc.fillStyle = "#F3EDE7";
      sc.fillRect(0, 0, sharp.width, sharp.height);
      sc.globalCompositeOperation = "lighten";
      sc.fillStyle = "#0B0A0D";
      sc.fillRect(0, 0, sharp.width, sharp.height);
      sc.globalCompositeOperation = "source-over";

      gl.bindTexture(gl.TEXTURE_2D, texS);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sharp);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      // Fluid velocity + heat field
      FW = 160;
      FH = Math.max(40, Math.round((160 * H) / W));
      const cells = FW * FH;
      fvx = new Float32Array(cells);
      fvy = new Float32Array(cells);
      fh = new Float32Array(cells);
      tmp = new Float32Array(cells);
      fbuf = new Uint8Array(cells * 4);

      gl.bindTexture(gl.TEXTURE_2D, texF);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, FW, FH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      focus = wide ? [W * 0.675, H * 0.37] : [W * 0.52, H * 0.34];
      if (!lens.x) {
        lens.x = lens.px = focus[0];
        lens.y = lens.py = focus[1];
      }
    };

    const injectFluid = (mx: number, my: number, dx: number, dy: number, strength = 1) => {
      const sp = Math.hypot(dx, dy);
      if (sp < 0.01) return;
      const cw = W / FW, ch = H / FH;
      const rad = 150 * clamp(I, 0.7, 1.4);
      const sig = 60 * clamp(I, 0.7, 1.4);
      const x0 = Math.max(0, Math.floor((mx - rad) / cw));
      const x1 = Math.min(FW - 1, Math.ceil((mx + rad) / cw));
      const y0 = Math.max(0, Math.floor((my - rad) / ch));
      const y1 = Math.min(FH - 1, Math.ceil((my + rad) / ch));
      for (let j = y0; j <= y1; j++) {
        for (let i = x0; i <= x1; i++) {
          const rx = (i + 0.5) * cw - mx;
          const ry = (j + 0.5) * ch - my;
          const dist = Math.hypot(rx, ry) + 0.01;
          if (dist > rad) continue;
          const w = Math.exp(-(dist * dist) / (2 * sig * sig)) * strength;
          const idx = j * FW + i;
          fvx[idx] += (0.55 * dx + (rx / dist) * sp * 0.45) * w;
          fvy[idx] += (0.55 * dy + (ry / dist) * sp * 0.45) * w;
          fh[idx] = Math.min(1, fh[idx] + w * Math.min(1, sp / 14) * 0.55);
        }
      }
    };

    const updateField = () => {
      const cells = FW * FH;
      for (let i = 0; i < cells; i++) {
        fvx[i] *= 0.915;
        fvy[i] *= 0.915;
        fh[i] *= 0.955;
      }
      if (ptr && (ptr.dx || ptr.dy) && !overNav) {
        injectFluid(ptr.x, ptr.y, ptr.dx, ptr.dy, clamp(I, 0.6, 1.6));
        ptr.dx = 0;
        ptr.dy = 0;
      }
      // Smooth 4-neighbor diffusion on velocity
      for (const arr of [fvx, fvy]) {
        for (let j = 0; j < FH; j++) {
          for (let i = 0; i < FW; i++) {
            const idx = j * FW + i;
            const l = i > 0 ? arr[idx - 1] : arr[idx];
            const r = i < FW - 1 ? arr[idx + 1] : arr[idx];
            const u = j > 0 ? arr[idx - FW] : arr[idx];
            const d = j < FH - 1 ? arr[idx + FW] : arr[idx];
            tmp[idx] = 0.6 * arr[idx] + 0.1 * (l + r + u + d);
          }
        }
        arr.set(tmp);
      }
      for (let i = 0; i < cells; i++) {
        fbuf[4 * i] = 255 * clamp((fvx[i] / 42) * 0.5 + 0.5, 0, 1);
        fbuf[4 * i + 1] = 255 * clamp((fvy[i] / 42) * 0.5 + 0.5, 0, 1);
        fbuf[4 * i + 2] = 255 * clamp(fh[i], 0, 1);
        fbuf[4 * i + 3] = 255;
      }
      gl.bindTexture(gl.TEXTURE_2D, texF);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FW, FH, gl.RGBA, gl.UNSIGNED_BYTE, fbuf);
    };

    const render = () => {
      if (!img || !W || !H) return;
      const now = performance.now();
      const t = (now - t0) / 1000;
      if (introT0 === null) introT0 = t;
      const intro = reduce ? 1 : clamp((t - introT0) / 1.9, 0, 1);

      const idle = now - lastMove > 2600;
      const auto = !inside || idle;
      let tx: number, ty: number, targetS: number;
      if (ptr && !auto) {
        tx = ptr.x;
        ty = ptr.y;
        targetS = overNav ? 0 : 1;
      } else {
        const scrollPhase = window.scrollY / Math.max(H, 600);
        tx = focus[0] + 100 * Math.sin(0.45 * t + scrollPhase * 1.4);
        ty = focus[1] + 80 * Math.sin(0.71 * t + 0.6 + scrollPhase * 1.8);
        targetS = intro > 0.6 ? 1 : 0;
      }
      if (overNav) {
        tx = lens.x;
        ty = lens.y;
        targetS = 0;
      }

      lens.px = lens.x;
      lens.py = lens.y;
      lens.x += (tx - lens.x) * 0.24;
      lens.y += (ty - lens.y) * 0.24;
      lens.vx = 0.7 * lens.vx + 0.3 * (lens.x - lens.px);
      lens.vy = 0.7 * lens.vy + 0.3 * (lens.y - lens.py);
      lens.sv += 0.16 * (targetS - lens.s);
      lens.sv *= 0.7;
      lens.s = clamp(lens.s + lens.sv, 0, 1.4);

      updateField();

      const rect = host.getBoundingClientRect();
      const scroll = reduce ? 0 : clamp(-rect.top / Math.max(rect.height, 1), 0, 1);

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // 1. Draw particles
      gl.useProgram(P.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      const bindAttr = (name: string, size: number, off: number) => {
        const loc = gl.getAttribLocation(P.p, name);
        if (loc >= 0) {
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 20, off);
        }
      };
      bindAttr("a_pos", 2, 0);
      bindAttr("a_lum", 1, 8);
      bindAttr("a_seed", 1, 12);
      bindAttr("a_kind", 1, 16);

      const u = P.u;
      gl.uniform2f(u.u_res, W, H);
      gl.uniform1f(u.u_dpr, dpr);
      gl.uniform1f(u.u_time, reduce ? 0 : t);
      gl.uniform1f(u.u_intro, intro);
      gl.uniform1f(u.u_scroll, scroll);
      gl.uniform1f(u.u_gb, gb);
      gl.uniform1f(u.u_gg, gg);
      gl.uniform3f(u.u_shock, shock[0], shock[1], shock[2]);
      gl.uniform3f(u.u_c1, c1[0], c1[1], c1[2]);
      gl.uniform3f(u.u_c2, c2[0], c2[1], c2[2]);
      gl.uniform3f(u.u_ink, ink[0], ink[1], ink[2]);
      gl.uniform2f(u.u_focus, focus[0], focus[1]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texF);
      gl.uniform1i(u.u_field, 0);
      gl.drawArrays(gl.POINTS, 0, nPts);

      // 2. Draw 3D refractive glass lens
      gl.useProgram(Lp.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, tri);
      const ap = gl.getAttribLocation(Lp.p, "a_p");
      gl.enableVertexAttribArray(ap);
      gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);

      const lu = Lp.u;
      const lensScale = (W < 760 ? 0.72 : 1) * clamp(I, 0.75, 1.35);
      const lensR = 118 * dpr * lensScale;
      gl.uniform2f(lu.u_res, canvas.width, canvas.height);
      gl.uniform1f(lu.u_dpr, dpr);
      gl.uniform1f(lu.u_time, t);
      gl.uniform1f(lu.u_mag, 1.12);
      gl.uniform4f(lu.u_lens, lens.x * dpr, lens.y * dpr, lensR, lens.s * (1 - scroll));
      gl.uniform2f(lu.u_vel, lens.vx * dpr, lens.vy * dpr);
      gl.uniform3f(lu.u_c1, c1[0], c1[1], c1[2]);
      gl.uniform3f(lu.u_c2, c2[0], c2[1], c2[2]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texS);
      gl.uniform1i(lu.u_sharp, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!alive || !visible || !img) return;
      render();
    };

    const movePtr = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      const x = cx - r.left, y = cy - r.top;
      inside = x >= -20 && x <= r.width + 20 && y >= -20 && y <= r.height + 20;
      if (ptr) {
        ptr.dx += x - ptr.x;
        ptr.dy += y - ptr.y;
        ptr.x = x;
        ptr.y = y;
      } else {
        ptr = { x, y, dx: 0, dy: 0 };
      }
      lastMove = performance.now();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      overNav = !!(e.target as HTMLElement | null)?.closest("header");
      movePtr(e.clientX, e.clientY);
    };
    const onPointerLeave = () => {
      inside = false;
      ptr = null;
    };
    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.closest("a, button, input, select, textarea, header")) return;
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (x >= 0 && x <= r.width && y >= 0 && y <= r.height) {
        shock = [x, y, (performance.now() - t0) / 1000];
        lens.sv += 0.35;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      const tc = e.touches[0];
      if (!tc) return;
      overNav = false;
      movePtr(tc.clientX, tc.clientY);
    };
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastScrollY;
      lastScrollY = y;
      if ((coarse || Math.abs(dy) > 2) && W > 0 && H > 0) {
        injectFluid(lens.x || focus[0], lens.y || focus[1], 0, -dy * 0.45, 0.7);
      }
    };

    const onReveal = () => {
      introT0 = (performance.now() - t0) / 1000;
      lens.s = 0;
      lens.sv = 0;
    };

    const ro = new ResizeObserver(build);
    ro.observe(host);
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0 });
    io.observe(host);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("preloader:reveal", onReveal);

    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => {
      img = image;
      build();
      setReady(true);
      if (!reduce) raf = requestAnimationFrame(loop);
      else render();
    };
    image.onerror = () => {
      const plain = new Image();
      plain.onload = () => { img = plain; build(); setReady(true); if (!reduce) raf = requestAnimationFrame(loop); else render(); };
      plain.src = src;
    };
    image.src = src;

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("preloader:reveal", onReveal);
    };
  }, [src, effect, intensity, accent]);

  // ---------------- 2D Canvas Effects (halftone, pixel, rgb, spotlight, float, none) ----------------
  useEffect(() => {
    if (effect === "screen") return;
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const I = clamp(intensity || 1, 0.4, 2);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = 0, H = 0, dpr = 1, alive = true, visible = true, raf = 0, last = performance.now();
    let img: HTMLImageElement | null = null;
    let base: HTMLCanvasElement | null = null;
    let tainted = false;
    let lum: Float32Array | null = null, cols = 0, rows = 0, cell = 8;
    let chan: HTMLCanvasElement[] = [];
    let gray: HTMLCanvasElement | null = null;
    let layer: HTMLCanvasElement | null = null;
    let small: HTMLCanvasElement | null = null;

    const st = { px: 0.62, py: 0.45, tx: 0.62, ty: 0.45, e: 0, te: 0, t: 0, lastMove: -99999, lastY: window.scrollY, sy: window.scrollY };
    const mk = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

    const prepare = () => {
      if (!img || !W || !H) return;
      base = mk(W * dpr, H * dpr);
      const b = base.getContext("2d")!;
      drawSubjectOn(b, img, base.width, base.height, W > H * 1.15, W < 600);
      tainted = false;
      try {
        if (effect === "halftone") {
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
          b.getImageData(0, 0, 1, 1);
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

    const coverDraw = (scale = 1, ox = 0, oy = 0, alpha = 1) => {
      if (!img) return;
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * scale;
      const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (W - dw) / 2 + ox, (H - dh > 0 ? 0 : (H - dh) * 0.35) + oy - (scale - 1) * dh * 0.1, dw, dh);
      ctx.globalAlpha = 1;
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
      const g2 = ctx.createRadialGradient(st.px * W, st.py * H, 0, st.px * W, st.py * H, (R / dpr) * 0.8);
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
      coverDraw(1.2, -ox * 1.6, -oy * 1.6, 0.16);
      ctx.globalCompositeOperation = "source-over";
      coverDraw(1.1 + st.e * 0.03, ox, oy, 1);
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
      if (sinceMove > 1800) {
        st.tx = 0.55 + 0.28 * Math.cos(phase * 2.4 + st.t * 0.35);
        st.ty = 0.5 + 0.34 * Math.sin(phase * 3.2 + st.t * 0.45);
      }
      st.px += (st.tx - st.px) * 0.1; st.py += (st.ty - st.py) * 0.1;
      st.e += (st.te - st.e) * 0.14; st.te *= 0.93;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!img) return;
      if (tainted || effect === "none") { coverDraw(1.04, (st.px - 0.5) * -14, -clamp(st.sy, 0, 600) * 0.06); return; }
      switch (effect) {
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

    const rel = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect();
      st.tx = clamp((cx - r.left) / r.width, -0.1, 1.1);
      st.ty = clamp((cy - r.top) / r.height, -0.1, 1.1);
      st.lastMove = performance.now();
    };
    let lx = 0, ly = 0;
    const onPointer = (e: PointerEvent) => {
      rel(e.clientX, e.clientY);
      st.te = Math.min(1, st.te + Math.hypot(e.clientX - lx, e.clientY - ly) * 0.012);
      lx = e.clientX; ly = e.clientY;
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
    image.onerror = () => {
      const plain = new Image(); plain.onload = () => { img = plain; tainted = true; resize(); setReady(true); if (!reduce) raf = requestAnimationFrame(loop); else frame(0); }; plain.src = src;
    };
    image.src = src;

    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchstart", onTouch); window.removeEventListener("scroll", onScroll);
    };
  }, [src, effect, intensity, accent]);

  return <canvas key={effect === "screen" ? "gl" : "2d"} ref={canvasRef} className={`herofx ${ready ? "ready" : ""} ${className}`} aria-hidden />;
}

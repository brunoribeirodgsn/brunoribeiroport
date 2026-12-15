"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { PreloaderConfig } from "../lib/content";

const FALLBACK: PreloaderConfig = {
  enabled: true,
  duration: 1750,
  logoText: "BRUNO",
  logoSuffix: ".",
  topLabel: "BRUNO RIBEIRO® — STUDIO",
  statusLoading: "RENDERING SEQUENCE",
  statusReady: "SEQUENCE READY",
  subtitle: "Motion & Web Design — Crafted for Impact",
  words: ["MOTION DESIGN", "3D & DIRECTION", "BRANDING", "WEB EXPERIENCE", "2027"],
  specLeft: "24 FPS · WEBGL2",
  specRight: "PORTFOLIO 2027",
  shutters: 5,
};

function easeTimeline(t: number) {
  if (t < 0.35) return 0.42 * (1 - Math.pow(1 - t / 0.35, 3));
  if (t < 0.55) return 0.42 + ((t - 0.35) / 0.2) * 0.14;
  const u = (t - 0.55) / 0.45;
  return 0.56 + 0.44 * (1 - Math.pow(1 - u, 3.2));
}

type Props = {
  config?: PreloaderConfig;
  accent?: string;
  preview?: boolean;
  replayKey?: number;
};

export function SitePreloader({ config, accent, preview = false, replayKey = 0 }: Props) {
  const pathname = usePathname();
  const cfg = { ...FALLBACK, ...config };
  const skip = !preview && (pathname?.startsWith("/admin") || cfg.enabled === false);

  const [pct, setPct] = useState(0);
  const [frame, setFrame] = useState(0);
  const [phase, setPhase] = useState<"load" | "hold" | "exit" | "done">(skip ? "done" : "load");

  const duration = Math.min(6000, Math.max(500, Number(cfg.duration) || 1750));
  const shutterCount = Math.min(7, Math.max(3, Number(cfg.shutters) || 5));

  useEffect(() => {
    if (skip) {
      setPhase("done");
      return;
    }
    if (!preview && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("done");
      return;
    }

    setPct(0);
    setFrame(0);
    setPhase("load");

    const prevOverflow = !preview ? document.body.style.overflow : "";
    if (!preview) document.body.style.overflow = "hidden";

    const start = performance.now();
    let raf = 0;
    let holdTimer = 0;
    let doneTimer = 0;
    let finished = false;

    const tick = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const val = Math.round(easeTimeline(t) * 100);
      setPct(val);
      setFrame(Math.floor((elapsed / 1000) * 24));

      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else if (!finished) {
        finished = true;
        setPct(100);
        setPhase("hold");
        holdTimer = window.setTimeout(() => {
          setPhase("exit");
          if (!preview) {
            document.body.style.overflow = prevOverflow;
            window.dispatchEvent(new Event("preloader:reveal"));
          }
          doneTimer = window.setTimeout(() => {
            setPhase(preview ? "hold" : "done");
          }, 880);
        }, 180);
      }
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(holdTimer);
      clearTimeout(doneTimer);
      if (!preview) document.body.style.overflow = prevOverflow;
    };
  }, [skip, preview, duration, replayKey]);

  if (phase === "done" || skip) return null;

  const words = cfg.words?.length ? cfg.words : FALLBACK.words;
  const wordIdx = Math.min(words.length - 1, Math.floor((pct / 100) * words.length));
  const secs = String(Math.floor(frame / 24)).padStart(2, "0");
  const frms = String(frame % 24).padStart(2, "0");
  const pctStr = String(pct).padStart(3, "0");

  return (
    <div
      className={`pre pre-${phase} ${preview ? "pre-preview" : ""}`}
      style={accent ? ({ "--ac": accent } as React.CSSProperties) : undefined}
      aria-hidden="true"
    >
      <div
        className="pre-shutters"
        style={{ gridTemplateColumns: `repeat(${shutterCount}, 1fr)` }}
      >
        {Array.from({ length: shutterCount }).map((_, i) => (
          <div key={i} className="pre-shutter" style={{ transitionDelay: `${i * 55}ms` }} />
        ))}
      </div>

      <div className="pre-stage">
        <div className="pre-grid" />
        <div className="pre-glow" style={{ "--p": `${pct}%` } as React.CSSProperties} />

        <div className="pre-top">
          <span>{cfg.topLabel}</span>
          <span className="pre-rec">
            <i /> {pct < 100 ? cfg.statusLoading : cfg.statusReady}
          </span>
          <span className="pre-tc">00:00:{secs}:{frms}</span>
        </div>

        <div className="pre-center">
          <div className="pre-tag" key={wordIdx}>
            <span>//</span> {words[wordIdx]}
          </div>

          <div className="pre-logo-wrap">
            <div className="pre-logo pre-logo-ghost">
              {cfg.logoText}<i>{cfg.logoSuffix}</i>
            </div>
            <div
              className="pre-logo pre-logo-fill"
              style={{ clipPath: `inset(-30% ${100 - pct}% -30% -30%)` }}
            >
              {cfg.logoText}<i>{cfg.logoSuffix}</i>
            </div>
            <div className="pre-beam" style={{ left: `${pct}%` }} />
          </div>

          {cfg.subtitle && <p className="pre-sub">{cfg.subtitle}</p>}
        </div>

        <div className="pre-bottom">
          <div className="pre-meta">
            <div className="pre-num">
              {pctStr}
              <span>%</span>
            </div>
            <div className="pre-specs">
              <span>{cfg.specLeft}</span>
              <span>{cfg.specRight}</span>
            </div>
          </div>

          <div className="pre-track">
            <div className="pre-bar" style={{ transform: `scaleX(${pct / 100})` }} />
            <div className="pre-playhead" style={{ left: `${pct}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

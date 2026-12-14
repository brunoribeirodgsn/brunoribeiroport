"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const WORDS = ["MOTION DESIGN", "3D & DIRECTION", "BRANDING", "WEB EXPERIENCE", "2027"];

function easeTimeline(t: number) {
  // Choreographed motion curve: snappy burst -> tension hold -> rocket to 100
  if (t < 0.35) return 0.42 * (1 - Math.pow(1 - t / 0.35, 3));
  if (t < 0.55) return 0.42 + ((t - 0.35) / 0.2) * 0.14;
  const u = (t - 0.55) / 0.45;
  return 0.56 + 0.44 * (1 - Math.pow(1 - u, 3.2));
}

export function SitePreloader() {
  const pathname = usePathname();
  const skip = pathname?.startsWith("/admin");

  const [pct, setPct] = useState(0);
  const [frame, setFrame] = useState(0);
  const [phase, setPhase] = useState<"load" | "hold" | "exit" | "done">(skip ? "done" : "load");

  useEffect(() => {
    if (skip) {
      setPhase("done");
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("done");
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const duration = 1750;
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
          document.body.style.overflow = prevOverflow;
          window.dispatchEvent(new Event("preloader:reveal"));
          doneTimer = window.setTimeout(() => {
            setPhase("done");
          }, 880);
        }, 180);
      }
    };

    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(holdTimer);
      clearTimeout(doneTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [skip]);

  if (phase === "done" || skip) return null;

  const wordIdx = Math.min(WORDS.length - 1, Math.floor((pct / 100) * WORDS.length));
  const secs = String(Math.floor(frame / 24)).padStart(2, "0");
  const frms = String(frame % 24).padStart(2, "0");
  const pctStr = String(pct).padStart(3, "0");

  return (
    <div className={`pre pre-${phase}`} aria-hidden="true">
      <div className="pre-shutters">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="pre-shutter" style={{ transitionDelay: `${i * 55}ms` }} />
        ))}
      </div>

      <div className="pre-stage">
        <div className="pre-grid" />
        <div className="pre-glow" style={{ "--p": `${pct}%` } as React.CSSProperties} />

        <div className="pre-top">
          <span>BRUNO RIBEIRO® — STUDIO</span>
          <span className="pre-rec">
            <i /> {pct < 100 ? "RENDERING SEQUENCE" : "SEQUENCE READY"}
          </span>
          <span className="pre-tc">00:00:{secs}:{frms}</span>
        </div>

        <div className="pre-center">
          <div className="pre-tag" key={wordIdx}>
            <span>//</span> {WORDS[wordIdx]}
          </div>

          <div className="pre-logo-wrap">
            <div className="pre-logo pre-logo-ghost">
              BRUNO<i>.</i>
            </div>
            <div
              className="pre-logo pre-logo-fill"
              style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
            >
              BRUNO<i>.</i>
            </div>
            <div className="pre-beam" style={{ left: `${pct}%` }} />
          </div>

          <p className="pre-sub">Motion &amp; Web Design — Crafted for Impact</p>
        </div>

        <div className="pre-bottom">
          <div className="pre-meta">
            <div className="pre-num">
              {pctStr}
              <span>%</span>
            </div>
            <div className="pre-specs">
              <span>24 FPS · WEBGL2</span>
              <span>PORTFOLIO 2027</span>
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

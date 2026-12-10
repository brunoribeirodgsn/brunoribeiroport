"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { ArrowUpRight } from "lucide-react";
import { dict, type Lang } from "../lib/i18n";

const LangCtx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "pt", setLang: () => {} });
export const useLang = () => {
  const { lang, setLang } = useContext(LangCtx);
  return { lang, setLang, t: dict[lang] };
};

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("pt");
  useEffect(() => {
    const saved = localStorage.getItem("lang") as Lang | null;
    const initial = saved ?? (navigator.language.toLowerCase().startsWith("pt") ? "pt" : "en");
    setLangState(initial);
    document.documentElement.lang = initial === "pt" ? "pt-BR" : "en";
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem("lang", l);
    document.documentElement.lang = l === "pt" ? "pt-BR" : "en";
  };
  return <LangCtx.Provider value={{ lang, setLang }}>{children}</LangCtx.Provider>;
}

/** Smooth scroll, custom cursor, reveal-on-scroll and magnetic buttons. */
export function SiteEffects() {
  const pathname = usePathname();
  const cursorRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const off = pathname.startsWith("/admin");

  useEffect(() => {
    if (off) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.querySelectorAll(".rv").forEach((el) => el.classList.add("in"));
      return;
    }
    const lenis = new Lenis({ lerp: 0.09, anchors: true });
    let raf = 0;
    const loop = (time: number) => { lenis.raf(time); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); lenis.destroy(); };
  }, []);

  useEffect(() => {
    if (off) return;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    const scan = () => document.querySelectorAll(".rv:not(.in)").forEach((el) => io.observe(el));
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [pathname]);

  useEffect(() => {
    if (off) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const cur = cursorRef.current; const label = labelRef.current;
    if (!cur || !label) return;
    document.documentElement.classList.add("has-cursor");
    let x = 0, y = 0, cx = 0, cy = 0, raf = 0;
    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-cursor], a, button");
      const text = target?.dataset.cursor ?? "";
      label.textContent = text;
      cur.classList.toggle("big", !!target && !!text);
      cur.classList.toggle("hover", !!target && !text);
      // magnetic
      const mag = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-magnetic]");
      document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
        if (el !== mag) el.style.transform = "";
      });
      if (mag) {
        const r = mag.getBoundingClientRect();
        mag.style.transform = `translate(${(x - (r.left + r.width / 2)) * 0.25}px, ${(y - (r.top + r.height / 2)) * 0.35}px)`;
      }
    };
    const tick = () => {
      cx += (x - cx) * 0.2; cy += (y - cy) * 0.2;
      cur.style.transform = `translate(${cx}px, ${cy}px)`;
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", move);
    raf = requestAnimationFrame(tick);
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); document.documentElement.classList.remove("has-cursor"); };
  }, []);

  if (off) return null;
  return <div className="cursor" ref={cursorRef} aria-hidden><span ref={labelRef} /></div>;
}

export function SiteHeader({ brand, active }: { brand: { name: string; suffix: string }; active?: "work" }) {
  const { lang, setLang, t } = useLang();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    let last = 0;
    const onScroll = () => { const y = window.scrollY; setSolid(y > 40); setHidden(y > last && y > 160 && !open); last = y; };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [open]);
  useEffect(() => { document.body.style.overflow = open ? "hidden" : ""; }, [open]);
  const links = [
    { label: t.nav.work, href: "/#trabalhos" }, { label: t.nav.services, href: "/#servicos" },
    { label: t.nav.process, href: "/#processo" }, { label: t.nav.contact, href: "/#contato" },
  ];
  return <header className={`hdr ${solid ? "solid" : ""} ${hidden ? "hide" : ""}`}>
    <Link href="/" className="logo" data-cursor="Home">{brand.name}<i>{brand.suffix}</i><sup>©</sup></Link>
    <nav className="hdr-nav">{links.map((l) => <Link key={l.href} href={l.href} className={active === "work" && l.href.endsWith("trabalhos") ? "on" : ""}>{l.label}</Link>)}</nav>
    <div className="hdr-right">
      <div className="lang" role="group" aria-label="Language">
        <button className={lang === "pt" ? "on" : ""} onClick={() => setLang("pt")}>PT</button><span>/</span>
        <button className={lang === "en" ? "on" : ""} onClick={() => setLang("en")}>EN</button>
      </div>
      <Link href="/#contato" className="pill-cta" data-magnetic>{t.cta}<ArrowUpRight size={15} /></Link>
      <button className={`burger ${open ? "open" : ""}`} onClick={() => setOpen(!open)} aria-label="Menu"><span /><span /></button>
    </div>
    <div className={`mnav ${open ? "open" : ""}`}>
      {links.map((l, i) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} style={{ transitionDelay: `${open ? 120 + i * 70 : 0}ms` }}><small>0{i + 1}</small>{l.label}</Link>)}
    </div>
  </header>;
}

export function SiteFooter({ brand, instagram, email }: { brand: { name: string; suffix: string; footer: string }; instagram: string; email: string }) {
  const { t } = useLang();
  const ftrRef = useRef<HTMLElement>(null);
  const markRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ftr = ftrRef.current;
    const mark = markRef.current;
    if (!ftr || !mark) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let ix = 0, iy = 0, tx = 0, ty = 0, a = 0;
    let inside = false, active = false, inView = false, raf = 0;

    const updateTarget = (cx: number, cy: number) => {
      const r = mark.getBoundingClientRect();
      tx = cx - r.left;
      ty = cy - r.top;
      const hit = tx >= -80 && ty >= -80 && tx <= r.width + 80 && ty <= r.height + 80;
      if (hit && !active) { ix = tx; iy = ty; }
      inside = hit;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      updateTarget(e.clientX, e.clientY);
    };
    const onTouch = (e: TouchEvent) => {
      const tc = e.touches[0];
      if (tc) updateTarget(tc.clientX, tc.clientY);
    };
    const onLeave = () => { inside = false; };

    const io = new IntersectionObserver(([en]) => {
      inView = en.isIntersecting;
      if (!inView) inside = false;
    }, { threshold: 0 });
    io.observe(ftr);

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!inView && !active) return;
      a += 0.08 * ((inside ? 1 : 0) - a);
      ix += 0.16 * (tx - ix);
      iy += 0.16 * (ty - iy);
      if (!inside && a < 0.003) {
        if (active) {
          active = false;
          mark.style.setProperty("--fa", "0");
        }
      } else {
        active = true;
        mark.style.setProperty("--fx", `${ix.toFixed(1)}px`);
        mark.style.setProperty("--fy", `${iy.toFixed(1)}px`);
        mark.style.setProperty("--fa", a.toFixed(3));
      }
    };

    ftr.addEventListener("pointermove", onMove, { passive: true });
    ftr.addEventListener("pointerleave", onLeave);
    ftr.addEventListener("touchmove", onTouch, { passive: true });
    ftr.addEventListener("touchend", onLeave);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ftr.removeEventListener("pointermove", onMove);
      ftr.removeEventListener("pointerleave", onLeave);
      ftr.removeEventListener("touchmove", onTouch);
      ftr.removeEventListener("touchend", onLeave);
    };
  }, []);

  return <footer className="ftr" ref={ftrRef}>
    <div className="ftr-mark" ref={markRef} aria-hidden>
      <div className="ftr-word ftr-word-base">{brand.name}<span>{brand.suffix}</span></div>
      <div className="ftr-word ftr-word-hi">{brand.name}<span>{brand.suffix}</span></div>
    </div>
    <div className="ftr-row">
      <p>© {new Date().getFullYear() < 2027 ? 2026 : new Date().getFullYear()} Bruno Ribeiro. {t.rights}</p>
      <div><a href={`mailto:${email}`}>{email}</a><a href={`https://instagram.com/${instagram.replace("@", "")}`} target="_blank" rel="noreferrer">Instagram {instagram}</a></div>
    </div>
  </footer>;
}

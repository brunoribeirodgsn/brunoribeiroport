"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ArrowRight, Play, X } from "lucide-react";
import type { PortfolioContent, Project } from "../lib/content";
import { serviceEn } from "../lib/i18n";
import { getToolDefinition } from "./ToolLogo";
import { SiteFooter, SiteHeader, useLang } from "./Chrome";
import { HeroFx } from "./HeroFx";

export const isDirectVideo = (url?: string) => !!url && /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);

function Counter({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const match = value.match(/^(\D*)(\d+)(.*)$/);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!match || !ref.current) return;
    const target = Number(match[2]);
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, (now - start) / 1600);
        setN(Math.round(target * (1 - Math.pow(1 - p, 4))));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.5 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!match) return <span>{value}</span>;
  return <span ref={ref}>{match[1]}{n}{match[3]}</span>;
}

export function ProjectMedia({ project, className = "" }: { project: Project; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const video = project.videos.find(isDirectVideo);
  return <div className={`pmedia ${className}`}
    onPointerEnter={() => ref.current?.play().catch(() => {})}
    onPointerLeave={() => { if (ref.current) { ref.current.pause(); ref.current.currentTime = 0; } }}>
    <img src={project.image} alt={project.title} loading="lazy" />
    {video && <video ref={ref} src={video} muted loop playsInline preload="metadata" />}
  </div>;
}

export function WorkCard({ project, index, viewLabel }: { project: Project; index: number; viewLabel: string }) {
  return <Link href={`/projetos/${encodeURIComponent(project.id)}`} className={`wcard rv w${index % 4}`} data-cursor={viewLabel} style={{ "--pc": project.color } as React.CSSProperties}>
    <ProjectMedia project={project} />
    <div className="wmeta">
      <span className="wnum">{String(index + 1).padStart(2, "0")}</span>
      <h3>{project.title}</h3>
      <p>{project.categories.join(" · ")}</p>
      <span className="wyear">{project.year}</span>
      <ArrowUpRight className="warrow" size={22} />
    </div>
  </Link>;
}

function ReelModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return <div className="modal" onClick={onClose}>
    <button className="modal-x" aria-label="Close"><X size={22} /></button>
    <video src="/reel.mp4" controls autoPlay playsInline onClick={(e) => e.stopPropagation()} />
  </div>;
}

function Manifesto({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = text.split(" ");
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const spans = Array.from(el.querySelectorAll("span"));
    const update = () => {
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (window.innerHeight * 0.85 - r.top) / (r.height + window.innerHeight * 0.35)));
      const lit = Math.round(p * spans.length);
      spans.forEach((s, i) => s.classList.toggle("lit", i < lit));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [text]);
  return <p className="manifesto-text" ref={ref}>{words.map((w, i) => <span key={i}>{w} </span>)}</p>;
}

function ContactForm({ content }: { content: PortfolioContent }) {
  const { t, lang } = useLang();
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setStatus("sending"); const form = event.currentTarget;
    try {
      const response = await fetch("/api/messages", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form).entries())) });
      if (!response.ok) throw new Error(); form.reset(); setStatus("success");
    } catch { setStatus("error"); }
  };
  return <form className="cform" onSubmit={submit}>
    <div className="frow"><label><span>{t.contact.name}</span><input name="name" required /></label><label><span>{t.contact.email}</span><input name="email" type="email" required /></label></div>
    <label><span>{t.contact.service}</span><select name="service" defaultValue=""><option value="" disabled>{t.contact.pick}</option>{content.services.map((s) => <option key={s.id} value={s.title}>{lang === "en" && serviceEn[s.id] ? serviceEn[s.id].title : s.title}</option>)}</select></label>
    <label><span>{t.contact.msg}</span><textarea name="message" required rows={4} /></label>
    <button className="pill-cta solid" data-magnetic disabled={status === "sending"}>{status === "sending" ? t.contact.sending : t.contact.send}<ArrowUpRight size={16} /></button>
    {status === "success" && <p className="fnote ok">{t.contact.ok}</p>}
    {status === "error" && <p className="fnote bad">{t.contact.err}</p>}
  </form>;
}

export function PortfolioSite({ content }: { content: PortfolioContent }) {
  const { t, lang } = useLang();
  const [reel, setReel] = useState(false);
  const [reelOk, setReelOk] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const visible = (id: string) => !content.hiddenSections.includes(id);

  useEffect(() => {
    fetch("/reel.mp4", { method: "HEAD" }).then((r) => setReelOk(r.ok && (r.headers.get("content-type") ?? "").startsWith("video"))).catch(() => {});
    fetch("/api/views", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: window.location.pathname }) }).catch(() => {});
    const el = heroRef.current; if (!el) return;
    let raf = 0;
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => el.style.setProperty("--sy", String(Math.min(window.scrollY, 900)))); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  const marquee = [...t.marquee, ...t.marquee];
  const projects = content.projects.slice(0, 6);
  const siteAccent = content.hero.trailColor || content.brand.accent || "#ff6b2c";
  useEffect(() => {
    document.documentElement.style.setProperty("--ac", siteAccent);
  }, [siteAccent]);
  const heroEyebrow = lang === "pt" && content.hero.eyebrow ? content.hero.eyebrow : t.hero.kicker;
  const heroTitleLines = lang === "pt" && content.hero.title ? content.hero.title.split(/\r?\n/).filter(Boolean) : [t.hero.l1, t.hero.l2];
  const heroAccent = lang === "pt" && content.hero.accentTitle ? content.hero.accentTitle : t.hero.l3;
  const heroSub = lang === "pt" && content.hero.description ? content.hero.description : t.hero.sub;
  const heroPrimary = lang === "pt" && content.hero.primaryCta ? content.hero.primaryCta : t.hero.start;
  const heroSecondary = lang === "pt" && content.hero.secondaryCta ? content.hero.secondaryCta : t.hero.projects;
  const primaryToProjects = /proj|trabalh|portf/i.test(heroPrimary);

  return <main className="site" style={{ "--ac": siteAccent } as React.CSSProperties}>
    <SiteHeader brand={content.brand} />

    <section className="hx" id="inicio" ref={heroRef}>
      <div className="hx-bg"><div className="mesh" /></div>
      <div className="hx-fx"><HeroFx src={content.hero.image} effect={content.hero.effect} intensity={content.hero.effectIntensity} accent={siteAccent} /></div>
      <div className="hx-copy">
        <span className="hero-eyebrow">{heroEyebrow}</span>
        <h1 className="hero-title" aria-label={`${heroTitleLines.join(" ")} ${heroAccent}`}>
          {heroTitleLines.map((line, idx) => (
            <span className="line" key={idx}><span style={{ animationDelay: `${0.1 + idx * 0.1}s` }}>{line}</span></span>
          ))}
          {heroAccent && <span className="line"><span style={{ animationDelay: `${0.1 + heroTitleLines.length * 0.1}s` }}><em>{heroAccent}</em></span></span>}
        </h1>
        <p className="hero-sub">{heroSub}</p>
        <div className="hx-actions">
          <Link href={primaryToProjects ? "/#trabalhos" : "/#contato"} className="btn-grad"><span>{heroPrimary}</span><i><ArrowUpRight size={14} /></i></Link>
          <Link href={primaryToProjects ? "/#contato" : "/#trabalhos"} className="btn-white"><span>{heroSecondary}</span><i><ArrowUpRight size={14} /></i></Link>
        </div>
      </div>
      {reelOk
        ? <button className="showreel" onClick={() => setReel(true)} data-cursor="Play"><span>{t.hero.reel}</span><i><Play size={11} fill="currentColor" /></i></button>
        : <Link href="/#trabalhos" className="showreel"><span>{t.hero.reel}</span><i><Play size={11} fill="currentColor" /></i></Link>}
    </section>

    <div className="marquee" aria-hidden><div>{marquee.map((m, i) => <span key={i}>{m}<b>✦</b></span>)}</div></div>

    {visible("projects") && <section className="sec" id="trabalhos">
      <div className="sec-head rv">
        <span className="mono">{t.work.eyebrow}</span>
        <h2>{t.work.title} <em>{t.work.accent}</em></h2>
        <Link href="/projetos" className="link-arrow" data-cursor={t.work.all}>{t.work.all}<ArrowRight size={16} /></Link>
      </div>
      <div className="wgrid">{projects.map((p, i) => <WorkCard key={p.id} project={p} index={i} viewLabel={t.work.view} />)}</div>
    </section>}

    <section className="manifesto"><Manifesto text={t.manifesto} /></section>

    {visible("services") && <section className="sec" id="servicos">
      <div className="sec-head rv"><span className="mono">{t.services.eyebrow}</span><h2>{t.services.title} <em>{t.services.accent}</em></h2></div>
      <div className="srows">{content.services.map((s, i) => {
        const tr = lang === "en" ? serviceEn[s.id] : undefined;
        return <div className="srow rv" key={s.id}>
          <span className="mono">{String(i + 1).padStart(2, "0")}</span>
          <h3>{tr?.title ?? s.title}</h3>
          <p>{tr?.description ?? s.description}</p>
          <ArrowUpRight size={26} className="sarrow" />
        </div>;
      })}</div>
    </section>}

    <section className="sec" id="processo">
      <div className="sec-head rv"><span className="mono">{t.process.eyebrow}</span><h2>{t.process.title} <em>{t.process.accent}</em></h2></div>
      <div className="steps">{t.process.steps.map((s, i) => <div className="step rv" key={s.t} style={{ transitionDelay: `${i * 90}ms` }}><span className="mono">0{i + 1}</span><h3>{s.t}</h3><p>{s.d}</p></div>)}</div>
    </section>

    <section className="stats">
      {content.stats.map((s) => <div key={s.label} className="stat rv"><strong><Counter value={s.value} /></strong><span className="mono">{s.label}</span></div>)}
    </section>

    {visible("tools") && <section className="chips-sec">
      <span className="mono">{t.tools}</span>
      <div className="chips">{content.tools.map((tool) => <span key={tool}>{getToolDefinition(tool)?.name ?? tool}</span>)}</div>
    </section>}

    {visible("clients") && <section className="chips-sec clients">
      <span className="mono">{t.clients}</span>
      <div className="client-run"><div>{[...content.clients, ...content.clients].map((c, i) => <span key={`${c.id}-${i}`}>{c.logo ? <img src={c.logo} alt={c.name} /> : c.name}</span>)}</div></div>
    </section>}

    {visible("testimonials") && <section className="sec" id="depoimentos">
      <div className="sec-head rv"><span className="mono">{t.testimonials.eyebrow}</span><h2>{t.testimonials.title} <em>{t.testimonials.accent}</em></h2></div>
      <div className="tgrid">{content.testimonials.map((q, i) => <figure className="tcard rv" key={q.id} style={{ transitionDelay: `${i * 100}ms` }}>
        <blockquote>“{q.quote}”</blockquote>
        <figcaption><span className="avatar">{q.avatar}</span><div><strong>{q.name}</strong><small>{q.role}</small></div></figcaption>
      </figure>)}</div>
    </section>}

    {visible("contact") && <section className="sec contact" id="contato">
      <span className="mono rv">{t.contact.eyebrow}</span>
      <h2 className="contact-title rv">{t.contact.title} <em>{t.contact.accent}</em></h2>
      <div className="contact-grid">
        <div className="contact-info rv">
          <a href={`mailto:${content.contact.email}`} data-cursor="Email"><small className="mono">{t.contact.mail}</small>{content.contact.email}</a>
          <a href={`https://wa.me/${content.contact.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" data-cursor="Chat"><small className="mono">{t.contact.wa}</small>{content.contact.whatsapp}</a>
          <p className="mono">{content.contact.location}</p>
        </div>
        <ContactForm content={content} />
      </div>
    </section>}

    <SiteFooter brand={content.brand} instagram={content.brand.instagram} email={content.contact.email} />
    {reel && <ReelModal onClose={() => setReel(false)} />}
  </main>;
}
"use client";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { PortfolioContent, Project } from "../lib/content";
import { SiteFooter, SiteHeader, useLang } from "./Chrome";

function videoSource(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) return { type: "embed", src: `https://www.youtube.com/embed/${parsed.pathname.slice(1)}` };
    if (parsed.hostname.includes("youtube.com")) {
      const id = parsed.searchParams.get("v") || parsed.pathname.split("/").filter(Boolean).pop();
      if (id) return { type: "embed", src: `https://www.youtube.com/embed/${id}` };
    }
    if (parsed.hostname.includes("vimeo.com")) return { type: "embed", src: `https://player.vimeo.com/video/${parsed.pathname.split("/").filter(Boolean).pop()}` };
    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return { type: "video", src: url };
  } catch { /* A malformed URL is shown as a safe external link below. */ }
  return { type: "link", src: url };
}

export function ProjectDetailPage({ content, project }: { content: PortfolioContent; project: Project }) {
  const { t } = useLang();
  const media = [project.image, ...project.gallery].filter((item, index, list) => item && list.indexOf(item) === index);
  const idx = content.projects.findIndex((p) => p.id === project.id);
  const next = content.projects[(idx + 1) % content.projects.length];
  const siteAccent = content.hero.trailColor || content.brand.accent || "#ff6b2c";
  return <main className="site" style={{ "--ac": siteAccent, "--pc": project.color } as React.CSSProperties}>
    <SiteHeader brand={content.brand} active="work" />
    <section className="case-hero">
      <Link href="/projetos" className="mono back">← {t.projects.back}</Link>
      <h1>{project.title}</h1>
      <div className="case-meta">
        <div><small className="mono">{t.case.cat}</small><span>{project.categories.join(" · ")}</span></div>
        <div><small className="mono">{t.case.year}</small><span>{project.year}</span></div>
        {project.url && project.url !== "#" && <a href={project.url} target="_blank" rel="noreferrer" className="pill-cta" data-magnetic>{t.case.visit}<ArrowUpRight size={15} /></a>}
      </div>
    </section>
    <div className="case-cover rv"><img src={project.image} alt={project.title} /></div>
    <section className="case-story">
      <span className="mono">01 / {t.case.overview}</span>
      <div><h2>{t.case.about}</h2>{project.content.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>
    </section>
    {media.length > 1 && <section className="case-gal"><span className="mono">02 / {t.case.gallery}</span>
      <div>{media.slice(1).map((src, i) => <a key={i} className="rv" href={src} target="_blank" rel="noreferrer"><img src={src} alt={`${project.title} ${i + 2}`} loading="lazy" /></a>)}</div>
    </section>}
    {!!project.videos.length && <section className="case-gal"><span className="mono">03 / {t.case.videos}</span>
      <div className="vids">{project.videos.map((url, i) => { const s = videoSource(url); return <div className="vframe rv" key={i}>{s.type === "embed" ? <iframe src={s.src} title={`${project.title} ${i + 1}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /> : s.type === "video" ? <video src={s.src} controls playsInline /> : <a href={s.src} target="_blank" rel="noreferrer">{t.case.open} <ArrowUpRight size={16} /></a>}</div>; })}</div>
    </section>}
    {next && next.id !== project.id && <Link href={`/projetos/${encodeURIComponent(next.id)}`} className="next-case" data-cursor="Next">
      <span className="mono">Next →</span><h2>{next.title}</h2>
    </Link>}
    <section className="cta-band"><h2>{t.case.nextTitle} <em>{t.case.nextAccent}</em></h2><Link href="/#contato" className="pill-cta solid big" data-magnetic>{t.projects.ctaBtn}<ArrowRight size={18} /></Link></section>
    <SiteFooter brand={content.brand} instagram={content.brand.instagram} email={content.contact.email} />
  </main>;
}

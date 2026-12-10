"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { PortfolioContent } from "../lib/content";
import { SiteFooter, SiteHeader, useLang } from "./Chrome";
import { WorkCard } from "./PortfolioSite";

export function ProjectsPage({ content }: { content: PortfolioContent }) {
  const { t } = useLang();
  const [filter, setFilter] = useState("__all");
  const categories = Array.from(new Set(content.projects.flatMap((p) => p.categories)));
  const projects = useMemo(() => filter === "__all" ? content.projects : content.projects.filter((p) => p.categories.includes(filter)), [content.projects, filter]);
  const siteAccent = content.hero.trailColor || content.brand.accent || "#ff6b2c";
  return <main className="site" style={{ "--ac": siteAccent } as React.CSSProperties}>
    <SiteHeader brand={content.brand} active="work" />
    <section className="page-hero">
      <span className="mono">{t.projects.eyebrow}</span>
      <h1>{t.projects.title} <em>{t.projects.accent}</em></h1>
      <div className="filters">
        {["__all", ...categories].map((c) => <button key={c} className={filter === c ? "on" : ""} onClick={() => setFilter(c)}>{c === "__all" ? t.projects.filter : c}</button>)}
      </div>
    </section>
    <section className="sec tight"><div className="wgrid" key={filter}>{projects.map((p, i) => <WorkCard key={p.id} project={p} index={i} viewLabel={t.work.view} />)}</div></section>
    <section className="cta-band">
      <h2>{t.projects.cta}</h2>
      <Link href="/#contato" className="pill-cta solid big" data-magnetic>{t.projects.ctaBtn}<ArrowRight size={18} /></Link>
    </section>
    <SiteFooter brand={content.brand} instagram={content.brand.instagram} email={content.contact.email} />
  </main>;
}

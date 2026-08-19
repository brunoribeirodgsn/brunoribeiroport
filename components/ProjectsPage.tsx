"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ExternalLink, Menu, X } from "lucide-react";
import type { PortfolioContent } from "../lib/content";
import { typographyVariables } from "../lib/typography";

export function ProjectsPage({ content }: { content: PortfolioContent }) {
  const [filter, setFilter] = useState("Todos"); const [menu, setMenu] = useState(false);
  const categories = ["Todos", ...Array.from(new Set(content.projects.flatMap((p) => p.categories)))];
  const projects = useMemo(() => filter === "Todos" ? content.projects : content.projects.filter((p) => p.categories.includes(filter)), [content.projects, filter]);
  return <main className="projects-page" style={{ "--accent": content.brand.accent, ...typographyVariables(content.typography) } as React.CSSProperties}>
    <header className="site-header"><div className="container header-inner"><Link className="brand" href="/">{content.brand.name}<em>{content.brand.suffix}</em></Link><nav><Link href="/">Início</Link><Link href="/#servicos">Serviços</Link><span className="active">Projetos</span><Link href="/#depoimentos">Depoimentos</Link><Link href="/#contato">Contato</Link></nav><Link className="header-cta" href="/#contato">{content.brand.headerCta} <ArrowRight size={16} /></Link><button className="menu-button" onClick={() => setMenu(!menu)} aria-label="Abrir menu">{menu ? <X /> : <Menu />}</button></div>{menu && <div className="mobile-nav"><Link href="/">Início</Link><Link href="/#servicos">Serviços</Link><Link href="/#contato">Contato</Link></div>}</header>
    <section className="projects-hero"><div className="projects-hero-glow" /><div className="container"><Link href="/" className="back-link"><ArrowLeft size={16} /> VOLTAR AO INÍCIO</Link><span className="eyebrow">{content.projectsPage.eyebrow}</span><h1>{content.projectsPage.title}<br /><em>{content.projectsPage.accentTitle}</em></h1><p>{content.projectsPage.description}</p><div className="portfolio-stats">{content.stats.map((s) => <div key={s.label}><strong>{s.value}</strong><small>{s.label}</small></div>)}</div></div></section>
    <section className="portfolio-list"><div className="container"><div className="filters">{categories.map((category) => <button key={category} onClick={() => setFilter(category)} className={filter === category ? "active" : ""}>{category}</button>)}</div><div className="portfolio-grid">{projects.map((p) => <article className="portfolio-card" key={p.id} style={{ "--project-color": p.color } as React.CSSProperties}><div><img src={p.image} alt={p.title} />{p.featured && <span>DESTAQUE</span>}<Link href={`/projetos/${encodeURIComponent(p.id)}`} aria-label={`Abrir ${p.title}`}><ExternalLink /></Link></div><section><div><h2>{p.title}</h2><p>{p.categories.join(" • ")} · {p.year}</p></div><Link href={`/projetos/${encodeURIComponent(p.id)}`}>VER PROJETO <ArrowRight size={16} /></Link></section></article>)}</div></div></section>
    <section className="project-cta"><div className="container"><div><span>{content.projectsPage.ctaEyebrow}</span><h2>{content.projectsPage.ctaTitle} <em>{content.projectsPage.ctaAccent}</em></h2><p>{content.projectsPage.ctaDescription}</p></div><Link href="/#contato">FALAR SOBRE MEU PROJETO <ArrowRight /></Link></div></section>
    <footer><div className="container footer-inner"><Link className="brand" href="/">{content.brand.name}<em>{content.brand.suffix}</em></Link><p>{content.brand.footer}</p></div></footer>
  </main>;
}

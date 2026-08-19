"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, BadgeCheck, Code2, ExternalLink, Heart, Instagram, Layers3,
  LayoutTemplate, Mail, Menu, MessageCircle, Monitor, MousePointer2, PenTool,
  Play, Quote, Rocket, Sparkles, Star, Users, X,
} from "lucide-react";
import type { PortfolioContent, Project, Service } from "../lib/content";
import { typographyVariables } from "../lib/typography";
import { ToolLogo, getToolDefinition } from "./ToolLogo";

const iconMap: Record<string, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  "pen-tool": PenTool, monitor: Monitor, badge: BadgeCheck, heart: Heart,
  layout: LayoutTemplate, play: Play,
};

function TiltVisual({ content }: { content: PortfolioContent }) {
  const ref = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState({ rx: 0, ry: 0, sy: 0 });
  useEffect(() => {
    const onScroll = () => setMotion((m) => ({ ...m, sy: Math.min(76, window.scrollY * 0.09) }));
    onScroll(); window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const onMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    const rect = ref.current?.getBoundingClientRect(); if (!rect) return;
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    setMotion((m) => ({ ...m, rx: y * -12, ry: x * 15 }));
  };
  return <div className="hero-stage" ref={ref} onPointerMove={onMove} onPointerLeave={() => setMotion((m) => ({ ...m, rx: 0, ry: 0 }))}>
    <div className="hero-orbit hero-orbit-a" /><div className="hero-orbit hero-orbit-b" />
    <div className="hero-art" style={{ transform: `translateY(${motion.sy}px) rotateX(${motion.rx}deg) rotateY(${motion.ry}deg)` }}>
      <div className="hero-art-glow" /><img src={content.hero.image} alt="Estação criativa futurista em 3D" draggable={false} />
      <div className="float-card card-design"><PenTool size={20} /><span>DESIGN<br />ESTRATÉGICO</span></div>
      <div className="float-card card-web"><Code2 size={21} /><span>WEB<br />DESIGN</span></div>
      <div className="float-card card-motion"><Layers3 size={20} /><span>EXPERIÊNCIAS<br />DIGITAIS</span></div>
    </div><div className="cursor-hint"><MousePointer2 size={14} /> mova o mouse</div>
  </div>;
}

function SectionHeading({ eyebrow, title, accent, align = "left" }: { eyebrow: string; title: string; accent?: string; align?: "left" | "center" }) {
  return <div className={`section-heading ${align === "center" ? "align-center" : ""}`}><span>{eyebrow}</span><h2>{title} {accent && <em>{accent}</em>}</h2></div>;
}

function ServiceCard({ service, index }: { service: Service; index: number }) {
  const Icon = iconMap[service.icon] ?? Sparkles;
  return <article className="service-card reveal"><div className="service-top"><span className="service-icon"><Icon size={26} strokeWidth={1.7} /></span><span className="service-num">0{index + 1}</span></div><h3>{service.title}</h3><p>{service.description}</p><a href="#projetos">VER PROJETOS <ArrowRight size={15} /></a></article>;
}

function ProjectCard({ project }: { project: Project }) {
  return <article className="project-card reveal" style={{ "--project-color": project.color } as React.CSSProperties}>
    <div className="project-image"><img src={project.image} alt={`Projeto ${project.title}`} />{project.featured && <span className="project-tag">DESTAQUE</span>}<Link href={`/projetos/${encodeURIComponent(project.id)}`} aria-label={`Abrir projeto ${project.title}`}><ExternalLink size={19} /></Link></div>
    <Link href={`/projetos/${encodeURIComponent(project.id)}`} className="project-info"><div><h3>{project.title}</h3><p>{project.categories.join(" • ")}</p></div><span>VER PROJETO <ArrowRight size={15} /></span></Link>
  </article>;
}

function ContactForm({ content }: { content: PortfolioContent }) {
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setStatus("sending"); const form = event.currentTarget;
    try {
      const response = await fetch("/api/messages", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form).entries())) });
      if (!response.ok) throw new Error(); form.reset(); setStatus("success");
    } catch { setStatus("error"); }
  };
  return <form className="contact-form" onSubmit={submit}>
    <div className="form-row"><label><span>SEU NOME</span><input name="name" required placeholder="Como podemos te chamar?" /></label><label><span>SEU E-MAIL</span><input name="email" type="email" required placeholder="voce@email.com" /></label></div>
    <label><span>SERVIÇO</span><select name="service" defaultValue=""><option value="" disabled>Selecione o serviço</option>{content.services.map((s) => <option key={s.id}>{s.title}</option>)}</select></label>
    <label><span>FALE SOBRE O PROJETO</span><textarea name="message" required rows={4} placeholder="Objetivos, prazos e o que você imagina..." /></label>
    <button disabled={status === "sending"}>{status === "sending" ? "ENVIANDO..." : "ENVIAR MENSAGEM"}<ArrowRight size={18} /></button>
    {status === "success" && <p className="form-note success">Mensagem recebida. Vou falar com você em breve!</p>}
    {status === "error" && <p className="form-note error">Não foi possível enviar agora. Tente novamente.</p>}
  </form>;
}

export function PortfolioSite({ content }: { content: PortfolioContent }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const visible = (id: string) => !content.hiddenSections.includes(id);
  const homeProjects = useMemo(() => content.projects.slice(0, 8), [content.projects]);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add("is-visible")), { threshold: 0.12 });
    document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
    let raf = 0; const parallax = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => document.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => { const rect = el.parentElement?.getBoundingClientRect(); if (rect) el.style.transform = `translate3d(0, ${rect.top * Number(el.dataset.parallax || 0.08)}px, 0)`; })); };
    window.addEventListener("scroll", parallax, { passive: true }); parallax();
    fetch("/api/views", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: window.location.pathname }) }).catch(() => {});
    return () => { observer.disconnect(); window.removeEventListener("scroll", parallax); cancelAnimationFrame(raf); };
  }, []);

  const sections: Record<string, React.ReactNode> = {
    tools: visible("tools") && <section className="tools-section" key="tools"><div className="container"><p className="micro-title">{content.headings.tools}</p><div className="tools-list">{content.tools.map((tool) => <span className="tool-tile" key={tool} title={getToolDefinition(tool)?.name ?? tool}><ToolLogo name={tool} /></span>)}</div></div></section>,
    clients: visible("clients") && <section className="clients-section" key="clients"><div className="container"><p className="micro-title">{content.headings.clients}</p><div className="clients-marquee"><div>{[...content.clients, ...content.clients].map((client, i) => <span className="client-mark" key={`${client.id}-${i}`}>{client.logo && <img src={client.logo} alt="" />}{client.name && <b>{client.name}</b>}</span>)}</div></div></div></section>,
    services: visible("services") && <section id="servicos" className="content-section services-section" key="services"><div className="parallax-glow glow-left" data-parallax="-0.06" /><div className="container"><SectionHeading eyebrow={content.headings.servicesEyebrow} title={content.headings.servicesTitle} accent={content.headings.servicesAccent} /><div className="services-grid">{content.services.map((s, i) => <ServiceCard key={s.id} service={s} index={i} />)}</div></div></section>,
    projects: visible("projects") && <section id="projetos" className="content-section projects-section" key="projects"><div className="parallax-glow glow-right" data-parallax="0.07" /><div className="container"><div className="heading-row"><SectionHeading eyebrow={content.headings.projectsEyebrow} title={content.headings.projectsTitle} accent={content.headings.projectsAccent} /><Link href="/projetos" className="text-link">VER TODOS OS PROJETOS <ArrowRight size={17} /></Link></div><div className="projects-grid">{homeProjects.map((p) => <ProjectCard key={p.id} project={p} />)}</div><Link href="/projetos" className="mobile-all-projects">VER TODOS OS PROJETOS <ArrowRight size={17} /></Link></div></section>,
    testimonials: visible("testimonials") && <section id="depoimentos" className="content-section testimonials-section" key="testimonials"><div className="container"><SectionHeading eyebrow={content.headings.testimonialsEyebrow} title={content.headings.testimonialsTitle} accent={content.headings.testimonialsAccent} align="center" /><div className="testimonials-grid">{content.testimonials.map((t, i) => <article className={`testimonial-card reveal ${i === 1 ? "featured" : ""}`} key={t.id}><Quote className="quote-icon" size={36} /><div className="stars">{Array.from({ length: t.rating }).map((_, x) => <Star key={x} size={14} fill="currentColor" />)}</div><p>“{t.quote}”</p><div className="person"><span>{t.avatar}</span><div><strong>{t.name}</strong><small>{t.role}</small></div></div></article>)}</div></div></section>,
    contact: visible("contact") && <section id="contato" className="content-section contact-section" key="contact"><div className="parallax-glow glow-contact" data-parallax="-0.08" /><div className="container contact-panel"><div className="contact-copy"><span className="eyebrow">{content.contact.eyebrow}</span><h2>{content.contact.title}<br /><em>{content.contact.accentTitle}</em></h2><p>{content.contact.description}</p><div className="contact-meta"><a href={`mailto:${content.contact.email}`}><Mail size={19} /><span><small>E-MAIL</small>{content.contact.email}</span></a><a href={`https://wa.me/${content.contact.whatsapp.replace(/\D/g, "")}`}><MessageCircle size={19} /><span><small>WHATSAPP</small>{content.contact.whatsapp}</span></a></div></div><ContactForm content={content} /></div></section>,
  };
  return <main style={{ "--accent": content.brand.accent, ...typographyVariables(content.typography) } as React.CSSProperties}>
    <header className="site-header"><div className="container header-inner"><a className="brand" href="#inicio">{content.brand.name}<em>{content.brand.suffix}</em></a><nav>{content.navigation.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}</nav><a className="header-cta" href="#contato">{content.brand.headerCta} <ArrowRight size={16} /></a><button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Abrir menu">{menuOpen ? <X /> : <Menu />}</button></div>{menuOpen && <div className="mobile-nav">{content.navigation.map((item) => <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>{item.label}<ArrowRight size={17} /></a>)}</div>}</header>
    <section id="inicio" className="hero"><div className="hero-gridlines" /><div className="hero-noise" /><div className="container hero-inner"><div className="hero-copy"><span className="eyebrow">{content.hero.eyebrow}</span><h1>{content.hero.title}<br /><em>{content.hero.accentTitle}</em></h1><p>{content.hero.description}</p><div className="hero-actions"><a href="#projetos" className="button-primary">{content.hero.primaryCta}<ArrowRight size={18} /></a><a href="#contato" className="button-ghost">{content.hero.secondaryCta}<MessageCircle size={17} /></a></div><div className="hero-stats">{content.stats.map((stat, i) => <div key={stat.label}><span className="stat-icon">{i === 0 ? <Sparkles /> : i === 1 ? <Users /> : <Rocket />}</span><strong>{stat.value}</strong><small>{stat.label}</small></div>)}</div></div><TiltVisual content={content} /></div><a href="#servicos" className="scroll-cue"><span />SCROLL</a></section>
    {content.sectionOrder.map((id) => sections[id]).filter(Boolean)}
    <footer><div className="container footer-inner"><a className="brand" href="#inicio">{content.brand.name}<em>{content.brand.suffix}</em></a><p>{content.brand.footer}</p><a href={`https://instagram.com/${content.brand.instagram.replace("@", "")}`}><Instagram size={17} />{content.brand.instagram}</a></div></footer>
  </main>;
}

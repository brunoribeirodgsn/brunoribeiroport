"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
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
  const { lang, t } = useLang();
  const isPt = lang === "pt";
  const siteAccent = content.hero.trailColor || content.brand.accent || "#ff6b2c";

  useEffect(() => {
    document.documentElement.style.setProperty("--ac", siteAccent);
  }, [siteAccent]);

  const paragraphs = (project.content || "")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const gallery = (project.gallery || []).filter(Boolean);
  const videos = (project.videos || []).filter(Boolean);
  const tags = (project.categories || []).filter(Boolean);

  const idx = content.projects.findIndex((p) => p.id === project.id);
  const prev = idx > 0 ? content.projects[idx - 1] : null;
  const next = idx >= 0 && idx < content.projects.length - 1 ? content.projects[idx + 1] : null;

  const clientLabel = project.client?.trim() || project.title;
  const roleLabel = project.role?.trim() || "Motion & Design";
  const categoryLabel = project.category || tags[0] || "Design";

  return (
    <main className="site" style={{ "--ac": siteAccent, "--pc": project.color } as React.CSSProperties}>
      <SiteHeader brand={content.brand} active="work" />

      <article className="case-v2">
        <Link href="/projetos" className="case-v2-back">
          <ArrowLeft size={14} />
          {isPt ? "Voltar aos projetos" : "Back to projects"}
        </Link>

        <h1 className="case-v2-title">{project.title}</h1>

        {project.description && (
          <p className="case-v2-summary">{project.description}</p>
        )}

        <dl className="case-v2-meta">
          <div>
            <dt>{isPt ? "Cliente" : "Client"}</dt>
            <dd>{clientLabel}</dd>
          </div>
          <div>
            <dt>{isPt ? "Ano" : "Year"}</dt>
            <dd>{project.year || "2026"}</dd>
          </div>
          <div>
            <dt>{isPt ? "Papel" : "Role"}</dt>
            <dd>{roleLabel}</dd>
          </div>
          <div>
            <dt>{isPt ? "Categoria" : "Category"}</dt>
            <dd>{categoryLabel}</dd>
          </div>
        </dl>

        {project.image && (
          <div className="case-v2-cover rv">
            <img src={project.image} alt={project.title} />
          </div>
        )}

        {paragraphs.length > 0 && (
          <div className="case-v2-body">
            {paragraphs.map((p, i) => (
              <p key={i} className="rv">{p}</p>
            ))}
          </div>
        )}

        {tags.length > 0 && (
          <div className="case-v2-tags">
            {tags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
        )}

        {project.url && project.url !== "#" && (
          <div className="case-v2-visit">
            <a href={project.url} target="_blank" rel="noreferrer" className="case-v2-btn">
              {t.case.visit} <ArrowUpRight size={16} />
            </a>
          </div>
        )}

        {videos.length > 0 && (
          <div className="case-v2-videos">
            {videos.map((url, i) => {
              const s = videoSource(url);
              return (
                <div className="vframe rv" key={i}>
                  {s.type === "embed" ? (
                    <iframe
                      src={s.src}
                      title={`${project.title} ${i + 1}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : s.type === "video" ? (
                    <video src={s.src} controls playsInline />
                  ) : (
                    <a href={s.src} target="_blank" rel="noreferrer">
                      {t.case.open} <ArrowUpRight size={16} />
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {gallery.length > 0 && (
          <div className="case-v2-gallery">
            {gallery.map((src, i) => (
              <a key={`${src}-${i}`} href={src} target="_blank" rel="noreferrer" className="case-v2-gitem rv">
                <img src={src} alt={`${project.title} ${i + 1}`} loading="lazy" />
              </a>
            ))}
          </div>
        )}

        {(prev || next) && (
          <nav className="case-v2-nav" aria-label={isPt ? "Navegação de projetos" : "Project navigation"}>
            {prev ? (
              <Link href={`/projetos/${encodeURIComponent(prev.id)}`} className="case-v2-navcard">
                <span className="case-v2-navlabel">
                  <ArrowLeft size={14} /> {isPt ? "Projeto anterior" : "Previous project"}
                </span>
                <span className="case-v2-navtitle">{prev.title}</span>
              </Link>
            ) : (
              <span />
            )}

            {next && (
              <Link href={`/projetos/${encodeURIComponent(next.id)}`} className="case-v2-navcard next">
                <span className="case-v2-navlabel">
                  {isPt ? "Próximo projeto" : "Next project"} <ArrowRight size={14} />
                </span>
                <span className="case-v2-navtitle">{next.title}</span>
              </Link>
            )}
          </nav>
        )}
      </article>

      <SiteFooter brand={content.brand} instagram={content.brand.instagram} email={content.contact.email} />
    </main>
  );
}

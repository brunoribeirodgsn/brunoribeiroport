import Link from "next/link";
import { ArrowLeft, ArrowRight, ExternalLink } from "lucide-react";
import type { PortfolioContent, Project } from "../lib/content";
import { typographyVariables } from "../lib/typography";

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
  const media = [project.image, ...project.gallery].filter((item, index, list) => item && list.indexOf(item) === index);
  return <main className="project-detail-page" style={{ "--accent": content.brand.accent, "--project-color": project.color, ...typographyVariables(content.typography) } as React.CSSProperties}>
    <header className="site-header"><div className="container header-inner"><Link className="brand" href="/">{content.brand.name}<em>{content.brand.suffix}</em></Link><nav><Link href="/">Início</Link><Link href="/projetos" className="active">Projetos</Link><Link href="/#contato">Contato</Link></nav><Link className="header-cta" href="/#contato">{content.brand.headerCta} <ArrowRight size={16} /></Link></div></header>

    <section className="case-hero"><div className="case-glow" /><div className="container"><Link href="/projetos" className="back-link"><ArrowLeft size={16} /> TODOS OS PROJETOS</Link><div className="case-heading"><div><span className="eyebrow">ESTUDO DE CASO · {project.year}</span><h1>{project.title}</h1><p>{project.description}</p><div className="case-tags">{project.categories.map((category) => <span key={category}>{category}</span>)}</div></div><aside><small>ANO</small><strong>{project.year}</strong><small>CATEGORIAS</small><strong>{project.categories.join(" / ")}</strong></aside></div></div></section>

    <div className="container case-cover"><img src={project.image} alt={`Capa do projeto ${project.title}`} /></div>

    <section className="case-story"><div className="container"><span className="case-index">01 / VISÃO GERAL</span><div className="case-copy"><h2>Sobre o projeto</h2><div>{project.content.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>{project.url && project.url !== "#" && <a href={project.url} target="_blank" rel="noreferrer">VISITAR PROJETO <ExternalLink size={16} /></a>}</div></div></section>

    {media.length > 1 && <section className="case-media"><div className="container"><span className="case-index">02 / GALERIA</span><h2>Imagens do projeto</h2><div className="case-gallery">{media.map((image, index) => <a href={image} target="_blank" rel="noreferrer" key={`${image}-${index}`}><img src={image} alt={`${project.title} — imagem ${index + 1}`} loading={index ? "lazy" : "eager"} /></a>)}</div></div></section>}

    {!!project.videos.length && <section className="case-videos"><div className="container"><span className="case-index">03 / VÍDEOS</span><h2>Projeto em movimento</h2><div className="video-grid">{project.videos.map((url, index) => { const source = videoSource(url); return <div className="video-frame" key={`${url}-${index}`}>{source.type === "embed" ? <iframe src={source.src} title={`${project.title} — vídeo ${index + 1}`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /> : source.type === "video" ? <video src={source.src} controls playsInline /> : <a href={source.src} target="_blank" rel="noreferrer">ABRIR VÍDEO <ExternalLink size={18} /></a>}</div>; })}</div></div></section>}

    <section className="case-next"><div className="container"><span>GOSTOU DO PROJETO?</span><h2>Vamos criar algo <em>memorável.</em></h2><Link href="/#contato">FALAR SOBRE MEU PROJETO <ArrowRight size={18} /></Link></div></section>
    <footer><div className="container footer-inner"><Link className="brand" href="/">{content.brand.name}<em>{content.brand.suffix}</em></Link><p>{content.brand.footer}</p></div></footer>
  </main>;
}

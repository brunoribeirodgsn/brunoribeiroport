"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown, ArrowUp, BarChart3, BriefcaseBusiness, Check, ChevronRight,
  CircleUserRound, Clapperboard, Eye, FolderOpen, Gauge, LayoutDashboard,
  ImagePlus, LoaderCircle, Mail, Menu, MessageSquareText, MonitorPlay, Play, Plus,
  Save, Settings, Sparkles, Star, Trash2, Type, UploadCloud, UsersRound, Wrench, X,
} from "lucide-react";
import type { ChatGPTUser } from "../app/chatgpt-auth";
import type { PortfolioContent, Project, Testimonial } from "../lib/content";
import { ToolLogo, toolCatalog } from "./ToolLogo";
import { HeroFx, heroEffects } from "./HeroFx";
import { SitePreloader } from "./SitePreloader";
import { fontOptions, typographyVariables } from "../lib/typography";

type Tab = "dashboard" | "hero" | "preloader" | "services" | "projects" | "tools" | "clients" | "testimonials" | "contact" | "typography" | "messages" | "settings";
type Message = { id: number; name: string; email: string; service: string; message: string; status: string; createdAt: string };

const nav: { id: Tab; label: string; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard }, { id: "hero", label: "Hero", icon: Sparkles },
  { id: "preloader", label: "Loading", icon: Clapperboard },
  { id: "services", label: "Serviços", icon: Wrench }, { id: "projects", label: "Projetos", icon: FolderOpen },
  { id: "tools", label: "Ferramentas", icon: BriefcaseBusiness }, { id: "clients", label: "Clientes", icon: UsersRound },
  { id: "testimonials", label: "Depoimentos", icon: Star }, { id: "contact", label: "Contato", icon: Mail },
  { id: "typography", label: "Tipografia", icon: Type },
  { id: "messages", label: "Mensagens", icon: MessageSquareText }, { id: "settings", label: "Configurações", icon: Settings },
];

function Field({ label, value, onChange, textarea = false, type = "text", placeholder }: { label: string; value: string; onChange: (value: string) => void; textarea?: boolean; type?: string; placeholder?: string }) {
  return <label className="admin-field"><span>{label}</span>{textarea ? <textarea value={value} placeholder={placeholder} rows={4} onChange={(e) => onChange(e.target.value)} /> : <input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}</label>;
}

function SelectField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="admin-field"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value)}>{fontOptions.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}</select></label>;
}

function RangeField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (value: number) => void }) {
  return <label className="admin-range"><span><b>{label}</b><output>{value}px</output></span><input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} /></label>;
}

function UploadButton({ onUploaded, label = "Enviar imagem" }: { onUploaded: (url: string) => void; label?: string }) {
  const [uploading, setUploading] = useState(false); const [error, setError] = useState("");
  const upload = async (file?: File) => {
    if (!file) return; setUploading(true); setError("");
    const form = new FormData(); form.append("file", file);
    try { const res = await fetch("/api/media", { method: "POST", body: form }); const data = await res.json(); if (!res.ok) throw new Error(data.error); onUploaded(data.url); }
    catch (e) { setError(e instanceof Error ? e.message : "Falha no upload"); } finally { setUploading(false); }
  };
  return <div className="upload-control"><label>{uploading ? <LoaderCircle className="spin" size={16} /> : <UploadCloud size={16} />}{uploading ? "Enviando..." : label}<input type="file" accept="image/*" onChange={(e) => upload(e.target.files?.[0])} /></label>{error && <small>{error}</small>}</div>;
}

function MultiImageUpload({ onUploaded }: { onUploaded: (urls: string[]) => void }) {
  const [uploading, setUploading] = useState(false); const [error, setError] = useState("");
  const upload = async (files?: FileList | null) => {
    if (!files?.length) return; setUploading(true); setError("");
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        const form = new FormData(); form.append("file", file);
        const response = await fetch("/api/media", { method: "POST", body: form });
        const data = await response.json(); if (!response.ok) throw new Error(data.error); urls.push(data.url);
      }
      onUploaded(urls);
    } catch (e) { setError(e instanceof Error ? e.message : "Falha no upload"); } finally { setUploading(false); }
  };
  return <div className="upload-control"><label>{uploading ? <LoaderCircle className="spin" size={16} /> : <ImagePlus size={16} />}{uploading ? "Enviando..." : "Enviar várias fotos"}<input type="file" multiple accept="image/*" onChange={(event) => upload(event.target.files)} /></label>{error && <small>{error}</small>}</div>;
}

function PanelTitle({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: React.ReactNode }) {
  return <div className="admin-panel-title"><div><span>{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

function Empty({ icon: Icon, title, text }: { icon: React.ComponentType<{ size?: number }>; title: string; text: string }) {
  return <div className="admin-empty"><Icon size={30} /><strong>{title}</strong><p>{text}</p></div>;
}

export function AdminPanel({ initialContent, user, stats }: { initialContent: PortfolioContent; user: ChatGPTUser; stats: { views: number; messages: number; newMessages: number } }) {
  const [content, setContent] = useState(initialContent); const [tab, setTab] = useState<Tab>("dashboard");
  const [replayKey, setReplayKey] = useState(0);
  const siteAccent = content.hero.trailColor || content.brand.accent || "#ff6b2c";
  useEffect(() => {
    document.documentElement.style.setProperty("--ac", siteAccent);
  }, [siteAccent]);
  const [saving, setSaving] = useState(false); const [saved, setSaved] = useState(false); const [dirty, setDirty] = useState(false);
  const [sidebar, setSidebar] = useState(false); const [messages, setMessages] = useState<Message[]>([]); const [loadingMessages, setLoadingMessages] = useState(false);
  const mutate = (fn: (prev: PortfolioContent) => PortfolioContent) => { setContent(fn); setDirty(true); setSaved(false); };
  const save = async () => { setSaving(true); setSaved(false); try { const response = await fetch("/api/content", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ content }) }); if (!response.ok) throw new Error(); setDirty(false); setSaved(true); setTimeout(() => setSaved(false), 2600); } finally { setSaving(false); } };
  useEffect(() => { const before = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); }; window.addEventListener("beforeunload", before); return () => window.removeEventListener("beforeunload", before); }, [dirty]);
  const newCount = useMemo(() => messages.filter((m) => m.status === "new").length || stats.newMessages, [messages, stats.newMessages]);
  const loadMessages = async () => { setLoadingMessages(true); try { const response = await fetch("/api/messages"); const data = await response.json(); setMessages(data.messages || []); } finally { setLoadingMessages(false); } };
  const selectTab = (value: Tab) => { setTab(value); setSidebar(false); window.scrollTo({ top: 0 }); if (value === "messages" && !messages.length) void loadMessages(); };
  const moveSection = (index: number, delta: number) => mutate((prev) => { const order = [...prev.sectionOrder]; const target = index + delta; if (target < 0 || target >= order.length) return prev; [order[index], order[target]] = [order[target], order[index]]; return { ...prev, sectionOrder: order }; });
  const toggleSection = (id: string) => mutate((prev) => ({ ...prev, hiddenSections: prev.hiddenSections.includes(id) ? prev.hiddenSections.filter((x) => x !== id) : [...prev.hiddenSections, id] }));
  const markMessage = async (message: Message) => { const status = message.status === "new" ? "read" : "new"; setMessages((prev) => prev.map((m) => m.id === message.id ? { ...m, status } : m)); await fetch("/api/messages", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: message.id, status }) }); };

  const dashboard = <>
    <PanelTitle eyebrow="VISÃO GERAL" title={`Olá, ${user.displayName.split(" ")[0]} 👋`} description="Gerencie seu portfólio com controle total e acompanhe o que está acontecendo." action={<Link href="/" target="_blank" className="admin-outline-button"><Eye size={16} /> Visualizar site</Link>} />
    <div className="metric-grid">
      {[{ label: "Visitas totais", value: stats.views.toLocaleString("pt-BR"), icon: BarChart3 }, { label: "Mensagens", value: stats.messages.toString(), icon: Mail }, { label: "Projetos publicados", value: content.projects.length.toString(), icon: FolderOpen }, { label: "Depoimentos", value: content.testimonials.length.toString(), icon: MessageSquareText }].map(({ label, value, icon: Icon }) => <article className="metric-card" key={label}><div><span>{label}</span><Icon size={20} /></div><strong>{value}</strong><small><b>Online</b> • atualizado agora</small><svg viewBox="0 0 200 40"><path d="M0 34 C24 15 38 29 60 21 S93 34 115 15 S150 23 170 8 S188 14 200 5" /></svg></article>)}
    </div>
    <div className="dashboard-grid"><section className="admin-card quick-editor"><div className="admin-card-head"><h2>EDITOR RÁPIDO — HERO</h2><button onClick={() => selectTab("hero")}>Abrir editor <ChevronRight size={15} /></button></div><div className="quick-grid"><div><Field label="SUBTÍTULO" value={content.hero.eyebrow} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, eyebrow: v } }))} /><Field label="TÍTULO PRINCIPAL" value={content.hero.title} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, title: v } }))} /><Field label="TÍTULO EM DESTAQUE" value={content.hero.accentTitle} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, accentTitle: v } }))} /><button className="admin-primary-button" onClick={save}><Save size={16} /> Salvar alterações</button></div><div className="quick-preview"><img src={content.hero.image} alt="Preview do hero" /><div><span>{content.hero.eyebrow}</span><strong>{content.hero.title}<em>{content.hero.accentTitle}</em></strong></div></div></div></section>
      <section className="admin-card section-order"><div className="admin-card-head"><h2>ORDEM E VISIBILIDADE</h2></div>{content.sectionOrder.map((id, i) => <div className="order-row" key={id}><span className="drag-index">{String(i + 1).padStart(2, "0")}</span><strong>{({ tools: "Ferramentas", clients: "Clientes", services: "Serviços", projects: "Projetos", testimonials: "Depoimentos", contact: "Contato" } as Record<string, string>)[id]}</strong><button onClick={() => moveSection(i, -1)} aria-label="Mover para cima"><ArrowUp size={14} /></button><button onClick={() => moveSection(i, 1)} aria-label="Mover para baixo"><ArrowDown size={14} /></button><button className={content.hiddenSections.includes(id) ? "off" : "on"} onClick={() => toggleSection(id)}>{content.hiddenSections.includes(id) ? "Oculta" : "Visível"}</button></div>)}</section>
    </div>
  </>;

  const hero = <><PanelTitle eyebrow="PRIMEIRA IMPRESSÃO" title="Hero e métricas" description="Edite a mensagem principal, os botões, a imagem 3D e os números de destaque." /><section className="admin-card editor-card"><div className="editor-split"><div className="field-stack"><Field label="SOBRELINHA" value={content.hero.eyebrow} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, eyebrow: v } }))} /><div className="field-row"><Field label="TÍTULO" value={content.hero.title} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, title: v } }))} /><Field label="DESTAQUE" value={content.hero.accentTitle} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, accentTitle: v } }))} /></div><Field label="DESCRIÇÃO" textarea value={content.hero.description} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, description: v } }))} /><div className="field-row"><Field label="BOTÃO PRINCIPAL" value={content.hero.primaryCta} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, primaryCta: v } }))} /><Field label="BOTÃO SECUNDÁRIO" value={content.hero.secondaryCta} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, secondaryCta: v } }))} /></div><Field label="URL DA IMAGEM" value={content.hero.image} onChange={(v) => mutate((p) => ({ ...p, hero: { ...p.hero, image: v } }))} /><UploadButton label="Trocar imagem do hero" onUploaded={(url) => mutate((p) => ({ ...p, hero: { ...p.hero, image: url } }))} /><label className="admin-field"><span>EFEITO DO HERO</span><select value={content.hero.effect ?? "screen"} onChange={(e) => mutate((p) => ({ ...p, hero: { ...p.hero, effect: e.target.value } }))}>{heroEffects.map((fx) => <option key={fx.id} value={fx.id}>{fx.label}</option>)}</select></label><div className="field-row"><label className="admin-field"><span>COR PRINCIPAL DO SITE &amp; EFEITO</span><div style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="color" value={content.hero.trailColor ?? content.brand.accent ?? "#ff6b2c"} onChange={(e) => { const v = e.target.value; mutate((p) => ({ ...p, brand: { ...p.brand, accent: v }, hero: { ...p.hero, trailColor: v } })); }} style={{ width: 44, height: 38, padding: 2, cursor: "pointer" }} /><input value={content.hero.trailColor ?? content.brand.accent ?? "#ff6b2c"} onChange={(e) => { const v = e.target.value; mutate((p) => ({ ...p, brand: { ...p.brand, accent: v }, hero: { ...p.hero, trailColor: v } })); }} placeholder="#ff6b2c" /></div></label><RangeField label="Intensidade do efeito (%)" value={Math.round((content.hero.effectIntensity ?? 1) * 100)} min={40} max={200} onChange={(value) => mutate((p) => ({ ...p, hero: { ...p.hero, effectIntensity: value / 100 } }))} /></div></div><div className="image-editor-preview"><HeroFx src={content.hero.image} effect={content.hero.effect ?? "screen"} intensity={content.hero.effectIntensity ?? 1} accent={content.hero.trailColor ?? "#ff6b2c"} /><span><MonitorPlay size={18} /> Prévia ao vivo — mova o mouse ou clique na imagem</span></div></div></section><section className="admin-card editor-card"><div className="admin-card-head"><h2>MÉTRICAS DO HERO</h2></div><div className="three-fields">{content.stats.map((item, i) => <div className="inline-editor" key={i}><Field label="VALOR" value={item.value} onChange={(v) => mutate((p) => ({ ...p, stats: p.stats.map((s, x) => x === i ? { ...s, value: v } : s) }))} /><Field label="RÓTULO" value={item.label} onChange={(v) => mutate((p) => ({ ...p, stats: p.stats.map((s, x) => x === i ? { ...s, label: v } : s) }))} /></div>)}</div></section></>;

  const services = <><PanelTitle eyebrow="OFERTA" title="Serviços" description="Cadastre, edite e remova os serviços que aparecem na vitrine." action={<button className="admin-primary-button" onClick={() => mutate((p) => ({ ...p, services: [...p.services, { id: `servico-${Date.now()}`, title: "Novo serviço", description: "Descreva o serviço oferecido.", icon: "sparkles" }] }))}><Plus size={16} /> Novo serviço</button>} /><div className="editor-list">{content.services.map((service, i) => <section className="admin-card list-editor" key={service.id}><div className="list-editor-index">{String(i + 1).padStart(2, "0")}</div><div className="list-editor-fields"><div className="field-row"><Field label="NOME" value={service.title} onChange={(v) => mutate((p) => ({ ...p, services: p.services.map((s, x) => x === i ? { ...s, title: v } : s) }))} /><Field label="ÍCONE" value={service.icon} onChange={(v) => mutate((p) => ({ ...p, services: p.services.map((s, x) => x === i ? { ...s, icon: v } : s) }))} /></div><Field label="DESCRIÇÃO" textarea value={service.description} onChange={(v) => mutate((p) => ({ ...p, services: p.services.map((s, x) => x === i ? { ...s, description: v } : s) }))} /></div><button className="icon-danger" onClick={() => mutate((p) => ({ ...p, services: p.services.filter((_, x) => x !== i) }))}><Trash2 size={17} /></button></section>)}</div></>;

  const projects = <><PanelTitle eyebrow="PORTFÓLIO" title="Projetos" description="Cada projeto abre como um estudo de caso com cliente, papel, texto, ano, categorias, galeria e vídeos." action={<button className="admin-primary-button" onClick={() => mutate((p) => ({ ...p, projects: [...p.projects, { id: `projeto-${Date.now()}`, title: "Novo projeto", client: "", role: "Motion & Web Designer", category: "Websites", categories: ["Websites"], year: String(new Date().getFullYear()), description: "Resumo curto do projeto com destaque para o resultado.", content: "Conte aqui o desafio, o processo e os resultados do projeto.", image: p.hero.image, gallery: [], videos: [], color: p.brand.accent, featured: false, url: "#" }] }))}><Plus size={16} /> Novo projeto</button>} /><div className="project-editor-grid">{content.projects.map((project, i) => <ProjectEditor key={project.id} project={project} index={i} update={(value) => mutate((p) => ({ ...p, projects: p.projects.map((item, x) => x === i ? value : item) }))} remove={() => mutate((p) => ({ ...p, projects: p.projects.filter((_, x) => x !== i) }))} upload={(url) => mutate((p) => ({ ...p, projects: p.projects.map((item, x) => x === i ? { ...item, image: url } : item) }))} />)}</div></>;

  const toolsPanel = <><PanelTitle eyebrow="STACK" title="Ferramentas e tecnologias" description="Selecione as ferramentas que você usa. O ícone oficial aparece automaticamente no site." /><section className="admin-card tool-picker">{toolCatalog.map((tool) => { const selected = content.tools.includes(tool.name); return <button key={tool.name} className={selected ? "selected" : ""} onClick={() => mutate((p) => ({ ...p, tools: selected ? p.tools.filter((name) => name !== tool.name) : [...p.tools, tool.name] }))}><span><ToolLogo name={tool.name} size={25} /></span><strong>{tool.name}</strong><small>{selected ? "Selecionada" : "Selecionar"}</small>{selected && <Check size={15} />}</button>; })}</section></>;

  const clientsPanel = <><PanelTitle eyebrow="PROVA SOCIAL" title="Marcas e clientes" description="Cadastre o nome e, se quiser, envie o logotipo. A marca se adapta automaticamente à faixa do site." action={<button className="admin-primary-button" onClick={() => mutate((p) => ({ ...p, clients: [...p.clients, { id: `cliente-${Date.now()}`, name: "Nova marca", logo: "" }] }))}><Plus size={16} /> Adicionar marca</button>} /><div className="client-editor-grid">{content.clients.map((client, i) => <section className="admin-card client-editor" key={client.id}><div className="client-logo-preview">{client.logo ? <img src={client.logo} alt={`Logo ${client.name}`} /> : <span>{client.name.slice(0, 2).toUpperCase()}</span>}</div><div className="client-editor-fields"><Field label="NOME / TEXTO" value={client.name} onChange={(value) => mutate((p) => ({ ...p, clients: p.clients.map((item, index) => index === i ? { ...item, name: value } : item) }))} /><Field label="URL DO LOGOTIPO" value={client.logo} placeholder="Opcional" onChange={(value) => mutate((p) => ({ ...p, clients: p.clients.map((item, index) => index === i ? { ...item, logo: value } : item) }))} /><UploadButton label="Enviar logotipo" onUploaded={(url) => mutate((p) => ({ ...p, clients: p.clients.map((item, index) => index === i ? { ...item, logo: url } : item) }))} /></div><button className="icon-danger" onClick={() => mutate((p) => ({ ...p, clients: p.clients.filter((_, index) => index !== i) }))}><Trash2 size={17} /></button></section>)}</div></>;

  const testimonials = <><PanelTitle eyebrow="CONFIANÇA" title="Depoimentos" description="Gerencie avaliações, autores, cargos e notas exibidas no site." action={<button className="admin-primary-button" onClick={() => mutate((p) => ({ ...p, testimonials: [...p.testimonials, { id: `depoimento-${Date.now()}`, name: "Novo cliente", role: "Cargo • Empresa", quote: "Escreva o depoimento aqui.", rating: 5, avatar: "NC" }] }))}><Plus size={16} /> Novo depoimento</button>} /><div className="editor-list">{content.testimonials.map((item, i) => <section className="admin-card list-editor testimonial-editor" key={item.id}><div className="avatar-preview">{item.avatar}</div><div className="list-editor-fields"><div className="field-row"><Field label="NOME" value={item.name} onChange={(v) => changeTestimonial(i, { ...item, name: v })} /><Field label="CARGO / EMPRESA" value={item.role} onChange={(v) => changeTestimonial(i, { ...item, role: v })} /></div><div className="field-row small-field"><Field label="INICIAIS" value={item.avatar} onChange={(v) => changeTestimonial(i, { ...item, avatar: v.slice(0, 3).toUpperCase() })} /><Field label="NOTA (1–5)" type="number" value={String(item.rating)} onChange={(v) => changeTestimonial(i, { ...item, rating: Math.min(5, Math.max(1, Number(v))) })} /></div><Field label="DEPOIMENTO" textarea value={item.quote} onChange={(v) => changeTestimonial(i, { ...item, quote: v })} /></div><button className="icon-danger" onClick={() => mutate((p) => ({ ...p, testimonials: p.testimonials.filter((_, x) => x !== i) }))}><Trash2 size={17} /></button></section>)}</div></>;
  function changeTestimonial(index: number, value: Testimonial) { mutate((p) => ({ ...p, testimonials: p.testimonials.map((t, i) => i === index ? value : t) })); }

  const contact = <><PanelTitle eyebrow="CONVERSÃO" title="Contato" description="Atualize a chamada final, seus canais e as informações de atendimento." /><section className="admin-card editor-card"><div className="field-stack"><Field label="SOBRELINHA" value={content.contact.eyebrow} onChange={(v) => mutate((p) => ({ ...p, contact: { ...p.contact, eyebrow: v } }))} /><div className="field-row"><Field label="TÍTULO" value={content.contact.title} onChange={(v) => mutate((p) => ({ ...p, contact: { ...p.contact, title: v } }))} /><Field label="DESTAQUE" value={content.contact.accentTitle} onChange={(v) => mutate((p) => ({ ...p, contact: { ...p.contact, accentTitle: v } }))} /></div><Field label="DESCRIÇÃO" textarea value={content.contact.description} onChange={(v) => mutate((p) => ({ ...p, contact: { ...p.contact, description: v } }))} /><div className="field-row"><Field label="E-MAIL" type="email" value={content.contact.email} onChange={(v) => mutate((p) => ({ ...p, contact: { ...p.contact, email: v } }))} /><Field label="WHATSAPP" value={content.contact.whatsapp} onChange={(v) => mutate((p) => ({ ...p, contact: { ...p.contact, whatsapp: v } }))} /></div><Field label="ATENDIMENTO / LOCALIZAÇÃO" value={content.contact.location} onChange={(v) => mutate((p) => ({ ...p, contact: { ...p.contact, location: v } }))} /></div></section></>;

  const typography = <>
    <PanelTitle eyebrow="IDENTIDADE VISUAL" title="Tipografia" description="Escolha as fontes e ajuste os tamanhos. A prévia é atualizada em tempo real antes de salvar." />
    <div className="typography-admin-grid">
      <section className="admin-card typography-controls">
        <div className="admin-card-head"><h2>FONTES</h2></div>
        <SelectField label="FONTE DOS TÍTULOS" value={content.typography.titleFont} onChange={(value) => mutate((p) => ({ ...p, typography: { ...p.typography, titleFont: value } }))} />
        <SelectField label="FONTE DOS SUBTÍTULOS" value={content.typography.subtitleFont} onChange={(value) => mutate((p) => ({ ...p, typography: { ...p.typography, subtitleFont: value } }))} />
        <SelectField label="FONTE DOS TEXTOS" value={content.typography.bodyFont} onChange={(value) => mutate((p) => ({ ...p, typography: { ...p.typography, bodyFont: value } }))} />
        <div className="admin-card-head typography-size-head"><h2>TAMANHOS</h2></div>
        <RangeField label="Título principal" value={content.typography.heroTitleSize} min={48} max={120} onChange={(value) => mutate((p) => ({ ...p, typography: { ...p.typography, heroTitleSize: value } }))} />
        <RangeField label="Títulos das seções" value={content.typography.sectionTitleSize} min={32} max={80} onChange={(value) => mutate((p) => ({ ...p, typography: { ...p.typography, sectionTitleSize: value } }))} />
        <RangeField label="Títulos dos cards" value={content.typography.cardTitleSize} min={14} max={30} onChange={(value) => mutate((p) => ({ ...p, typography: { ...p.typography, cardTitleSize: value } }))} />
        <RangeField label="Subtítulos" value={content.typography.subtitleSize} min={8} max={20} onChange={(value) => mutate((p) => ({ ...p, typography: { ...p.typography, subtitleSize: value } }))} />
        <RangeField label="Textos" value={content.typography.bodySize} min={12} max={24} onChange={(value) => mutate((p) => ({ ...p, typography: { ...p.typography, bodySize: value } }))} />
      </section>
      <section className="admin-card typography-preview" style={typographyVariables(content.typography) as React.CSSProperties}>
        <span className="preview-eyebrow">PRÉ-VISUALIZAÇÃO</span>
        <h2>Design que cria<br /><em>experiências.</em></h2>
        <h3>Identidade visual e presença digital</h3>
        <p>Veja como títulos, subtítulos e textos serão apresentados no seu portfólio. Você pode combinar fontes diferentes e controlar cada tamanho.</p>
        <div className="preview-card"><strong>Projeto em destaque</strong><small>Website • Branding • 2026</small></div>
      </section>
    </div>
  </>;

  const messagesPanel = <><PanelTitle eyebrow="LEADS" title={`Mensagens ${newCount ? `(${newCount} novas)` : ""}`} description="Pedidos de orçamento e contatos recebidos diretamente pelo formulário do site." />{loadingMessages ? <Empty icon={LoaderCircle} title="Carregando mensagens" text="Só um instante..." /> : messages.length ? <div className="message-list">{messages.map((m) => <article className={`admin-card message-row ${m.status}`} key={m.id}><span className="message-avatar">{m.name.split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase()}</span><div className="message-from"><strong>{m.name}</strong><a href={`mailto:${m.email}`}>{m.email}</a></div><div className="message-copy"><small>{m.service || "Contato geral"}</small><p>{m.message}</p></div><div className="message-actions"><time>{new Date(m.createdAt).toLocaleDateString("pt-BR")}</time><button onClick={() => markMessage(m)}>{m.status === "new" ? "Marcar como lida" : "Marcar como nova"}</button></div></article>)}</div> : <Empty icon={Mail} title="Nenhuma mensagem ainda" text="Os contatos enviados pelo site aparecerão aqui." />}</>;

  const preloaderPanel = <>
    <PanelTitle
      eyebrow="ENTRADA CINEMATOGRÁFICA"
      title="Tela de Loading"
      description="Configure o tempo, os textos, o timecode e as cortinas do loading exibido ao entrar ou atualizar o site."
      action={<button className="admin-primary-button" onClick={() => setReplayKey((k) => k + 1)}><Play size={15} /> Reproduzir preview</button>}
    />
    <section className="admin-card editor-card">
      <div className="preloader-admin-grid">
        <div className="field-stack">
          <div className="preloader-toggle-row">
            <label className="featured-check">
              <input
                type="checkbox"
                checked={content.preloader.enabled !== false}
                onChange={(e) => mutate((p) => ({ ...p, preloader: { ...p.preloader, enabled: e.target.checked } }))}
              />
              Ativar loading ao entrar e atualizar o site
            </label>
          </div>
          <label className="admin-range">
            <span>
              <b>Tempo de loading</b>
              <output>{(content.preloader.duration / 1000).toFixed(2)}s</output>
            </span>
            <input
              type="range"
              min={600}
              max={5000}
              step={50}
              value={content.preloader.duration}
              onChange={(e) => mutate((p) => ({ ...p, preloader: { ...p.preloader, duration: Number(e.target.value) } }))}
            />
          </label>
          <label className="admin-field">
            <span>CORTINAS NA SAÍDA</span>
            <select
              value={String(content.preloader.shutters || 5)}
              onChange={(e) => mutate((p) => ({ ...p, preloader: { ...p.preloader, shutters: Number(e.target.value) } }))}
            >
              <option value="3">3 cortinas largas</option>
              <option value="5">5 cortinas (padrão cinema)</option>
              <option value="7">7 cortinas finas</option>
            </select>
          </label>
          <div className="field-row">
            <Field label="LOGO PRINCIPAL" value={content.preloader.logoText} onChange={(v) => mutate((p) => ({ ...p, preloader: { ...p.preloader, logoText: v } }))} />
            <Field label="SUFIXO (COR DESTAQUE)" value={content.preloader.logoSuffix} onChange={(v) => mutate((p) => ({ ...p, preloader: { ...p.preloader, logoSuffix: v } }))} />
          </div>
          <Field label="SUBTÍTULO (ITÁLICO)" value={content.preloader.subtitle} onChange={(v) => mutate((p) => ({ ...p, preloader: { ...p.preloader, subtitle: v } }))} />
          <Field
            label="PALAVRAS ANIMADAS (SEPARE POR VÍRGULA)"
            value={(content.preloader.words || []).join(", ")}
            onChange={(v) => mutate((p) => ({ ...p, preloader: { ...p.preloader, words: v.split(",").map((w) => w.trim()).filter(Boolean) } }))}
          />
          <Field label="TEXTO DO TOPO ESQUERDO" value={content.preloader.topLabel} onChange={(v) => mutate((p) => ({ ...p, preloader: { ...p.preloader, topLabel: v } }))} />
          <div className="field-row">
            <Field label="STATUS CARREGANDO" value={content.preloader.statusLoading} onChange={(v) => mutate((p) => ({ ...p, preloader: { ...p.preloader, statusLoading: v } }))} />
            <Field label="STATUS PRONTO" value={content.preloader.statusReady} onChange={(v) => mutate((p) => ({ ...p, preloader: { ...p.preloader, statusReady: v } }))} />
          </div>
          <div className="field-row">
            <Field label="RODAPÉ ESQUERDO" value={content.preloader.specLeft} onChange={(v) => mutate((p) => ({ ...p, preloader: { ...p.preloader, specLeft: v } }))} />
            <Field label="RODAPÉ DIREITO" value={content.preloader.specRight} onChange={(v) => mutate((p) => ({ ...p, preloader: { ...p.preloader, specRight: v } }))} />
          </div>
        </div>
        <div className="preloader-preview-col">
          <div className="preloader-preview-box">
            <SitePreloader config={content.preloader} accent={siteAccent} preview replayKey={replayKey} />
          </div>
          <small className="field-help">A cor do loading acompanha automaticamente a cor principal do site ({siteAccent}). Clique em &ldquo;Reproduzir preview&rdquo; para testar o tempo e as cortinas.</small>
        </div>
      </div>
    </section>
  </>;

  const settings = <><PanelTitle eyebrow="IDENTIDADE E NAVEGAÇÃO" title="Configurações gerais" description="Ajuste sua marca, cor principal, redes sociais, menu e organização das seções." /><div className="settings-grid"><section className="admin-card editor-card"><div className="admin-card-head"><h2>IDENTIDADE</h2></div><Field label="NOME DA MARCA" value={content.brand.name} onChange={(v) => mutate((p) => ({ ...p, brand: { ...p.brand, name: v } }))} /><Field label="SUFIXO" value={content.brand.suffix} onChange={(v) => mutate((p) => ({ ...p, brand: { ...p.brand, suffix: v } }))} /><Field label="INSTAGRAM" value={content.brand.instagram} onChange={(v) => mutate((p) => ({ ...p, brand: { ...p.brand, instagram: v } }))} /><label className="admin-field color-field"><span>COR PRINCIPAL DO SITE &amp; ADMIN</span><div><input type="color" value={siteAccent} onChange={(e) => mutate((p) => ({ ...p, brand: { ...p.brand, accent: e.target.value }, hero: { ...p.hero, trailColor: e.target.value } }))} /><input value={siteAccent} onChange={(e) => mutate((p) => ({ ...p, brand: { ...p.brand, accent: e.target.value }, hero: { ...p.hero, trailColor: e.target.value } }))} /></div></label></section><section className="admin-card editor-card"><div className="admin-card-head"><h2>NAVEGAÇÃO</h2></div>{content.navigation.map((item, i) => <div className="field-row" key={i}><Field label="RÓTULO" value={item.label} onChange={(v) => mutate((p) => ({ ...p, navigation: p.navigation.map((x, n) => n === i ? { ...x, label: v } : x) }))} /><Field label="DESTINO" value={item.href} onChange={(v) => mutate((p) => ({ ...p, navigation: p.navigation.map((x, n) => n === i ? { ...x, href: v } : x) }))} /></div>)}</section></div><section className="admin-card section-order full-order"><div className="admin-card-head"><h2>ORDEM E VISIBILIDADE DAS SEÇÕES</h2></div>{content.sectionOrder.map((id, i) => <div className="order-row" key={id}><span className="drag-index">{String(i + 1).padStart(2, "0")}</span><strong>{({ tools: "Ferramentas", clients: "Clientes", services: "Serviços", projects: "Projetos", testimonials: "Depoimentos", contact: "Contato" } as Record<string, string>)[id]}</strong><button onClick={() => moveSection(i, -1)}><ArrowUp size={14} /></button><button onClick={() => moveSection(i, 1)}><ArrowDown size={14} /></button><button className={content.hiddenSections.includes(id) ? "off" : "on"} onClick={() => toggleSection(id)}>{content.hiddenSections.includes(id) ? "Oculta" : "Visível"}</button></div>)}</section></>;

  const sectionCopy = <>
    <section className="admin-card editor-card copy-settings"><div className="admin-card-head"><h2>TEXTOS GERAIS</h2></div><div className="field-row"><Field label="BOTÃO DO CABEÇALHO" value={content.brand.headerCta} onChange={(v) => mutate((p) => ({ ...p, brand: { ...p.brand, headerCta: v } }))} /><Field label="RODAPÉ" value={content.brand.footer} onChange={(v) => mutate((p) => ({ ...p, brand: { ...p.brand, footer: v } }))} /></div></section>
    <section className="admin-card editor-card copy-settings"><div className="admin-card-head"><h2>TÍTULOS DAS SEÇÕES</h2></div><div className="field-row"><Field label="FERRAMENTAS" value={content.headings.tools} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, tools: v } }))} /><Field label="CLIENTES" value={content.headings.clients} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, clients: v } }))} /></div><div className="three-fields"><Field label="SERVIÇOS — SOBRELINHA" value={content.headings.servicesEyebrow} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, servicesEyebrow: v } }))} /><Field label="SERVIÇOS — TÍTULO" value={content.headings.servicesTitle} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, servicesTitle: v } }))} /><Field label="SERVIÇOS — DESTAQUE" value={content.headings.servicesAccent} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, servicesAccent: v } }))} /></div><div className="three-fields"><Field label="PROJETOS — SOBRELINHA" value={content.headings.projectsEyebrow} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, projectsEyebrow: v } }))} /><Field label="PROJETOS — TÍTULO" value={content.headings.projectsTitle} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, projectsTitle: v } }))} /><Field label="PROJETOS — DESTAQUE" value={content.headings.projectsAccent} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, projectsAccent: v } }))} /></div><div className="three-fields"><Field label="DEPOIMENTOS — SOBRELINHA" value={content.headings.testimonialsEyebrow} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, testimonialsEyebrow: v } }))} /><Field label="DEPOIMENTOS — TÍTULO" value={content.headings.testimonialsTitle} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, testimonialsTitle: v } }))} /><Field label="DEPOIMENTOS — DESTAQUE" value={content.headings.testimonialsAccent} onChange={(v) => mutate((p) => ({ ...p, headings: { ...p.headings, testimonialsAccent: v } }))} /></div></section>
    <section className="admin-card editor-card copy-settings"><div className="admin-card-head"><h2>PÁGINA DE PROJETOS</h2></div><div className="three-fields"><Field label="SOBRELINHA" value={content.projectsPage.eyebrow} onChange={(v) => mutate((p) => ({ ...p, projectsPage: { ...p.projectsPage, eyebrow: v } }))} /><Field label="TÍTULO" value={content.projectsPage.title} onChange={(v) => mutate((p) => ({ ...p, projectsPage: { ...p.projectsPage, title: v } }))} /><Field label="DESTAQUE" value={content.projectsPage.accentTitle} onChange={(v) => mutate((p) => ({ ...p, projectsPage: { ...p.projectsPage, accentTitle: v } }))} /></div><Field label="DESCRIÇÃO" textarea value={content.projectsPage.description} onChange={(v) => mutate((p) => ({ ...p, projectsPage: { ...p.projectsPage, description: v } }))} /><div className="field-row"><Field label="CTA — SOBRELINHA" value={content.projectsPage.ctaEyebrow} onChange={(v) => mutate((p) => ({ ...p, projectsPage: { ...p.projectsPage, ctaEyebrow: v } }))} /><Field label="CTA — TÍTULO" value={content.projectsPage.ctaTitle} onChange={(v) => mutate((p) => ({ ...p, projectsPage: { ...p.projectsPage, ctaTitle: v } }))} /></div><div className="field-row"><Field label="CTA — DESTAQUE" value={content.projectsPage.ctaAccent} onChange={(v) => mutate((p) => ({ ...p, projectsPage: { ...p.projectsPage, ctaAccent: v } }))} /><Field label="CTA — DESCRIÇÃO" value={content.projectsPage.ctaDescription} onChange={(v) => mutate((p) => ({ ...p, projectsPage: { ...p.projectsPage, ctaDescription: v } }))} /></div></section>
  </>;

  const panels: Record<Tab, React.ReactNode> = { dashboard, hero, preloader: preloaderPanel, services, projects, tools: toolsPanel, clients: clientsPanel, testimonials, contact, typography, messages: messagesPanel, settings: <>{settings}{sectionCopy}</> };
  return <main className="admin-shell" style={{ "--accent": siteAccent, "--ac": siteAccent } as React.CSSProperties}>
    <aside className={sidebar ? "open" : ""}><div className="admin-brand"><strong>{content.brand.name}<em>{content.brand.suffix}</em></strong><span>PAINEL ADMIN</span></div><nav>{nav.map(({ id, label, icon: Icon }) => <button key={id} className={tab === id ? "active" : ""} onClick={() => selectTab(id)}><Icon size={18} />{label}{id === "messages" && newCount > 0 && <b>{newCount}</b>}</button>)}</nav><div className="admin-side-bottom"><Link href="/" target="_blank"><Eye size={17} /><span><strong>Visualizar site</strong><small>Abrir em nova aba</small></span></Link><div><CircleUserRound size={28} /><span><strong>{user.displayName}</strong><small>Administrador</small></span></div></div></aside>
    {sidebar && <button className="admin-overlay" onClick={() => setSidebar(false)} aria-label="Fechar menu" />}
    <div className="admin-main"><header><button className="admin-mobile-menu" onClick={() => setSidebar(!sidebar)}>{sidebar ? <X /> : <Menu />}</button><div className="admin-search"><Gauge size={16} /><span>{nav.find((item) => item.id === tab)?.label}</span></div><div className="admin-user"><span>{user.displayName}<small>Online</small></span><CircleUserRound size={30} /></div></header><div className="admin-content">{panels[tab]}</div></div>
    <div className={`admin-savebar ${dirty || saved ? "visible" : ""}`}><span>{saved ? <><Check size={17} /> Alterações salvas</> : "Você tem alterações não salvas"}</span>{!saved && <button onClick={save} disabled={saving}>{saving ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />}{saving ? "Salvando..." : "Salvar no site"}</button>}</div>
  </main>;
}

function ProjectEditor({ project, index, update, remove, upload }: { project: Project; index: number; update: (value: Project) => void; remove: () => void; upload: (url: string) => void }) {
  const [galleryUrl, setGalleryUrl] = useState("");
  const categories = project.categories.join(", ");
  const setCategories = (value: string) => { const list = value.split(",").map((item) => item.trim()).filter(Boolean); update({ ...project, categories: list, category: list[0] || "Geral" }); };
  const addGalleryUrl = () => { if (!galleryUrl.trim()) return; update({ ...project, gallery: [...project.gallery, galleryUrl.trim()] }); setGalleryUrl(""); };
  return <section className="admin-card project-editor"><div className="project-editor-image"><img src={project.image} alt={project.title} /><span>{String(index + 1).padStart(2, "0")}</span></div><div className="project-editor-body"><div className="field-row"><Field label="TÍTULO" value={project.title} onChange={(v) => update({ ...project, title: v })} /><Field label="ANO" value={project.year} placeholder="2026" onChange={(v) => update({ ...project, year: v })} /></div><div className="field-row"><Field label="CLIENTE" value={project.client || ""} placeholder="Nome do cliente" onChange={(v) => update({ ...project, client: v })} /><Field label="PAPEL / FUNÇÃO" value={project.role || ""} placeholder="Motion & Web Designer" onChange={(v) => update({ ...project, role: v })} /></div><Field label="CATEGORIAS / TAGS (SEPARE POR VÍRGULA)" value={categories} onChange={setCategories} /><Field label="RESUMO (TOPO DA PÁGINA)" textarea value={project.description} onChange={(v) => update({ ...project, description: v })} /><Field label="TEXTO COMPLETO DO PROJETO" textarea value={project.content} onChange={(v) => update({ ...project, content: v })} /><div className="field-row"><Field label="LINK EXTERNO (OPCIONAL)" value={project.url} onChange={(v) => update({ ...project, url: v })} /><Field label="URL DA CAPA" value={project.image} onChange={(v) => update({ ...project, image: v })} /></div><div className="project-subeditor"><div className="project-subeditor-head"><strong>GALERIA DE FOTOS</strong><MultiImageUpload onUploaded={(urls) => update({ ...project, gallery: [...project.gallery, ...urls] })} /></div><div className="gallery-url-row"><input value={galleryUrl} onChange={(event) => setGalleryUrl(event.target.value)} placeholder="Cole a URL de uma imagem" /><button onClick={addGalleryUrl}><Plus size={14} /> Adicionar</button></div>{!!project.gallery.length && <div className="admin-gallery">{project.gallery.map((image, galleryIndex) => <div key={`${image}-${galleryIndex}`}><img src={image} alt="" /><button aria-label="Remover foto" onClick={() => update({ ...project, gallery: project.gallery.filter((_, itemIndex) => itemIndex !== galleryIndex) })}><X size={14} /></button></div>)}</div>}</div><div className="project-subeditor"><div className="project-subeditor-head"><strong>VÍDEOS</strong><button className="subeditor-add" onClick={() => update({ ...project, videos: [...project.videos, ""] })}><Plus size={14} /> Link de vídeo</button></div><small className="field-help">Aceita YouTube, Vimeo ou link direto de MP4/WebM.</small>{project.videos.map((video, videoIndex) => <div className="video-link-row" key={videoIndex}><input value={video} placeholder="https://youtube.com/watch?v=..." onChange={(event) => update({ ...project, videos: project.videos.map((item, itemIndex) => itemIndex === videoIndex ? event.target.value : item) })} /><button onClick={() => update({ ...project, videos: project.videos.filter((_, itemIndex) => itemIndex !== videoIndex) })}><Trash2 size={15} /></button></div>)}</div><div className="project-editor-actions"><UploadButton label="Trocar capa" onUploaded={upload} /><label className="featured-check"><input type="checkbox" checked={project.featured} onChange={(e) => update({ ...project, featured: e.target.checked })} />Destaque</label><label className="project-color"><input type="color" value={project.color} onChange={(e) => update({ ...project, color: e.target.value })} /></label><button className="icon-danger" onClick={remove}><Trash2 size={17} /></button></div></div></section>;
}

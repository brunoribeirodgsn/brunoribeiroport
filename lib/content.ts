import { ensureDbSchema, getDb } from "../db";
import { portfolioState } from "../db/schema";

export type Service = { id: string; title: string; description: string; icon: string };
export type Project = {
  id: string; title: string; category: string; categories: string[]; year: string;
  client?: string; role?: string;
  description: string; content: string; image: string; gallery: string[]; videos: string[];
  color: string; featured: boolean; url: string;
};
export type Client = { id: string; name: string; logo: string };
export type Testimonial = { id: string; name: string; role: string; quote: string; rating: number; avatar: string };
export type Typography = {
  titleFont: string; subtitleFont: string; bodyFont: string;
  heroTitleSize: number; sectionTitleSize: number; cardTitleSize: number;
  subtitleSize: number; bodySize: number;
};
export type PreloaderConfig = {
  enabled: boolean;
  duration: number;
  logoText: string;
  logoSuffix: string;
  topLabel: string;
  statusLoading: string;
  statusReady: string;
  subtitle: string;
  words: string[];
  specLeft: string;
  specRight: string;
  shutters: number;
};
export type PortfolioContent = {
  brand: { name: string; suffix: string; accent: string; instagram: string; headerCta: string; footer: string };
  navigation: { label: string; href: string }[];
  hero: { eyebrow: string; title: string; accentTitle: string; description: string; primaryCta: string; secondaryCta: string; image: string; effect: string; effectIntensity: number; trailColor: string };
  preloader: PreloaderConfig;
  stats: { value: string; label: string }[]; tools: string[]; clients: Client[];
  services: Service[]; projects: Project[]; testimonials: Testimonial[];
  headings: {
    tools: string; clients: string;
    servicesEyebrow: string; servicesTitle: string; servicesAccent: string;
    projectsEyebrow: string; projectsTitle: string; projectsAccent: string;
    testimonialsEyebrow: string; testimonialsTitle: string; testimonialsAccent: string;
  };
  projectsPage: { eyebrow: string; title: string; accentTitle: string; description: string; ctaEyebrow: string; ctaTitle: string; ctaAccent: string; ctaDescription: string };
  contact: { eyebrow: string; title: string; accentTitle: string; description: string; email: string; whatsapp: string; location: string };
  typography: Typography;
  sectionOrder: string[]; hiddenSections: string[];
};

const projectArt = (title: string, color: string, motif: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="580" viewBox="0 0 900 580"><defs><radialGradient id="g" cx="68%" cy="45%"><stop offset="0" stop-color="${color}" stop-opacity=".52"/><stop offset=".5" stop-color="#0b1a20"/><stop offset="1" stop-color="#030607"/></radialGradient></defs><rect width="900" height="580" rx="28" fill="url(#g)"/><circle cx="670" cy="265" r="135" fill="none" stroke="${color}" stroke-width="2" opacity=".6"/><circle cx="670" cy="265" r="94" fill="none" stroke="${color}" opacity=".3"/><path d="M80 430 C250 310 340 500 520 350 S760 180 850 240" fill="none" stroke="${color}" stroke-width="3" opacity=".35"/><rect x="62" y="62" width="776" height="456" rx="22" fill="none" stroke="#fff" stroke-opacity=".12"/><text x="84" y="132" fill="#fff" font-family="Arial" font-size="23" letter-spacing="5">BRUNO / SELECTED WORK</text><text x="84" y="395" fill="#fff" font-family="Arial" font-size="66" font-weight="700">${title}</text><text x="86" y="441" fill="${color}" font-family="Arial" font-size="20" letter-spacing="7">${motif}</text></svg>`)}`;

export const defaultContent: PortfolioContent = {
  brand: { name: "BRUNO", suffix: ".", accent: "#12d8f4", instagram: "@brunoribeirodgsn", headerCta: "VAMOS CONVERSAR", footer: "© 2026 Bruno Ribeiro. Todos os direitos reservados." },
  navigation: [{ label: "Início", href: "#inicio" }, { label: "Serviços", href: "#servicos" }, { label: "Projetos", href: "#projetos" }, { label: "Depoimentos", href: "#depoimentos" }, { label: "Contato", href: "#contato" }],
  hero: { eyebrow: "OLÁ, EU SOU BRUNO", title: "DESIGNER &", accentTitle: "WEB DESIGNER", description: "Transformo ideias em experiências digitais memoráveis. Design estratégico, interfaces interativas e sites que geram resultados reais.", primaryCta: "VER PROJETOS", secondaryCta: "VAMOS CONVERSAR", image: "/hero-bust.jpg", effect: "screen", effectIntensity: 1, trailColor: "#ff6b2c" },
  preloader: {
    enabled: true,
    duration: 1750,
    logoText: "BRUNO",
    logoSuffix: ".",
    topLabel: "BRUNO RIBEIRO® — STUDIO",
    statusLoading: "RENDERING SEQUENCE",
    statusReady: "SEQUENCE READY",
    subtitle: "Motion & Web Design — Crafted for Impact",
    words: ["MOTION DESIGN", "3D & DIRECTION", "BRANDING", "WEB EXPERIENCE", "2027"],
    specLeft: "24 FPS · WEBGL2",
    specRight: "PORTFOLIO 2027",
    shutters: 5,
  },
  stats: [{ value: "10+", label: "ANOS DE EXPERIÊNCIA" }, { value: "150+", label: "CLIENTES ATENDIDOS" }, { value: "250+", label: "PROJETOS ENTREGUES" }],
  tools: ["Ps", "Ai", "Figma", "Xd", "Webflow", "React", "Next.js", "TypeScript", "Sass", "Vercel"],
  clients: ["AURORA", "NEXORA", "VERTEX", "LUMEN", "INÖVVA", "CREATIVA", "FLOWING"].map((name, index) => ({ id: `cliente-${index + 1}`, name, logo: "" })),
  services: [
    { id: "design", title: "Design Gráfico", description: "Peças visuais que comunicam com clareza e impacto para meios digitais e impressos.", icon: "pen-tool" },
    { id: "web", title: "Web Design", description: "Sites modernos, responsivos e focados na melhor experiência para o usuário.", icon: "monitor" },
    { id: "brand", title: "Identidade Visual", description: "Marcas autênticas, consistentes e prontas para ocupar seu espaço no mercado.", icon: "badge" },
    { id: "social", title: "Social Media", description: "Conteúdo estratégico e visual para conectar marcas com pessoas nas redes sociais.", icon: "heart" },
    { id: "landing", title: "Landing Pages", description: "Páginas de alta conversão para captar leads e transformar atenção em resultado.", icon: "layout" },
    { id: "video", title: "Edição de Vídeo", description: "Edição criativa para vídeos que engajam, informam e elevam sua comunicação.", icon: "play" },
  ],
  projects: [
    { id: "inovva", title: "Inövva", category: "Websites", description: "Experiência digital para uma marca de inovação.", image: projectArt("INÖVVA", "#12d8f4", "FUTURE / DIGITAL"), color: "#12d8f4", featured: true, url: "#" },
    { id: "nexora", title: "Nexora", category: "Websites", description: "Plataforma tecnológica com direção visual premium.", image: projectArt("NEXORA", "#25a6ff", "AI / PLATFORM"), color: "#25a6ff", featured: true, url: "#" },
    { id: "vertex", title: "Vertex", category: "Landing Pages", description: "Landing page estratégica de alta conversão.", image: projectArt("VERTEX", "#2ee8c3", "STRATEGY / GROWTH"), color: "#2ee8c3", featured: false, url: "#" },
    { id: "pulsar", title: "Pulsar", category: "Landing Pages", description: "Campanha digital com movimento e profundidade.", image: projectArt("PULSAR", "#00d9ff", "MOTION / SALES"), color: "#00d9ff", featured: false, url: "#" },
    { id: "orbis", title: "Orbis", category: "Websites", description: "Visualização de dados transformada em narrativa.", image: projectArt("ORBIS", "#50c7ff", "DATA / STORY"), color: "#50c7ff", featured: false, url: "#" },
    { id: "creativa", title: "Creativa", category: "Social Media", description: "Sistema visual flexível para uma agência criativa.", image: projectArt("CREATIVA", "#39e6d0", "SOCIAL / PEOPLE"), color: "#39e6d0", featured: false, url: "#" },
    { id: "lumen", title: "Lumen", category: "Branding", description: "Identidade sofisticada para uma marca de tecnologia.", image: projectArt("LUMEN", "#f5aa42", "BRAND / LIGHT"), color: "#f5aa42", featured: false, url: "#" },
    { id: "flowing", title: "Flowing", category: "UI/UX", description: "Interface simples, eficiente e poderosa.", image: projectArt("FLOWING", "#b8eaff", "PRODUCT / UX"), color: "#b8eaff", featured: false, url: "#" },
  ].map((project) => ({
    ...project,
    categories: [project.category],
    year: "2026",
    content: project.description,
    gallery: [],
    videos: [],
  })),
  testimonials: [
    { id: "rafael", name: "Rafael Lima", role: "CEO • Orbis", quote: "O projeto superou nossas expectativas. Profissional dedicado, atencioso e com excelente capacidade de entender o negócio.", rating: 5, avatar: "RL" },
    { id: "mariana", name: "Mariana Costa", role: "Marketing Manager • Nexora", quote: "Trabalhar com o Bruno foi um divisor de águas. Entregou um site moderno, rápido e com uma experiência incrível.", rating: 5, avatar: "MC" },
    { id: "joao", name: "João Mendes", role: "Fundador • Vertex", quote: "A atenção aos detalhes e o cuidado com o design fizeram toda a diferença no resultado final.", rating: 5, avatar: "JM" },
  ],
  headings: { tools: "FERRAMENTAS & TECNOLOGIAS", clients: "MARCAS QUE CONFIAM NO MEU TRABALHO", servicesEyebrow: "O QUE EU FAÇO", servicesTitle: "SOLUÇÕES QUE", servicesAccent: "GERAM IMPACTO", projectsEyebrow: "TRABALHOS SELECIONADOS", projectsTitle: "PROJETOS QUE", projectsAccent: "FALAM POR MIM", testimonialsEyebrow: "O QUE DIZEM SOBRE MEU TRABALHO", testimonialsTitle: "PARCERIAS QUE", testimonialsAccent: "VIRAM RESULTADO" },
  projectsPage: { eyebrow: "PORTFÓLIO", title: "PROJETOS QUE", accentTitle: "GERAM RESULTADO", description: "Cada projeto une estratégia, design e tecnologia com um único objetivo: impulsionar marcas e criar experiências memoráveis.", ctaEyebrow: "VAMOS CONVERSAR?", ctaTitle: "Tem um", ctaAccent: "projeto em mente?", ctaDescription: "Vamos transformar sua ideia em uma experiência digital de impacto." },
  contact: { eyebrow: "VAMOS CONVERSAR?", title: "Tem um projeto", accentTitle: "em mente?", description: "Conte sua ideia e vamos transformar sua visão em uma experiência digital de impacto.", email: "contato@brunoribeiro.com", whatsapp: "+55 24 99927-8489", location: "Atendimento online • Todo o Brasil" },
  typography: {
    titleFont: "Arial, Helvetica, sans-serif",
    subtitleFont: "Arial, Helvetica, sans-serif",
    bodyFont: "Arial, Helvetica, sans-serif",
    heroTitleSize: 82,
    sectionTitleSize: 55,
    cardTitleSize: 17,
    subtitleSize: 11,
    bodySize: 15,
  },
  sectionOrder: ["tools", "clients", "services", "projects", "testimonials", "contact"], hiddenSections: [],
};

export async function getPortfolioContent(): Promise<PortfolioContent> {
  try {
    await ensureDbSchema();
    const [row] = await getDb().select().from(portfolioState).limit(1);
    if (row?.content) {
      const saved = JSON.parse(row.content) as Partial<Omit<PortfolioContent, "clients" | "projects">> & { clients?: Array<Client | string>; projects?: Array<Partial<Project> & Pick<Project, "id" | "title">> };
      const tools = (saved.tools ?? defaultContent.tools).map((tool) => ({ ps: "Photoshop", ai: "Illustrator", xd: "Adobe XD" }[tool.trim().toLowerCase()] ?? tool.trim()));
      const clients = (saved.clients ?? defaultContent.clients).map((client, index) => typeof client === "string"
        ? { id: `cliente-${index + 1}-${client.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, name: client, logo: "" }
        : { id: client.id || `cliente-${index + 1}`, name: client.name || "Cliente", logo: client.logo || "" });
      const projects = (saved.projects ?? defaultContent.projects).map((project, index) => {
        const fallback = defaultContent.projects[index] ?? defaultContent.projects[0];
        const category = project.category || project.categories?.[0] || fallback.category;
        return {
          ...fallback, ...project,
          category,
          categories: project.categories?.filter(Boolean).length ? project.categories.filter(Boolean) : [category],
          year: project.year || "2026",
          content: project.content || project.description || fallback.description,
          gallery: Array.isArray(project.gallery) ? project.gallery.filter(Boolean) : [],
          videos: Array.isArray(project.videos) ? project.videos.filter(Boolean) : [],
        } as Project;
      });
      return {
        ...defaultContent,
        ...saved,
        tools,
        clients,
        projects,
        brand: { ...defaultContent.brand, ...saved.brand },
        hero: { ...defaultContent.hero, ...saved.hero, image: !saved.hero?.image || saved.hero.image === "/hero-portal.webp" ? defaultContent.hero.image : saved.hero.image },
        preloader: {
          ...defaultContent.preloader,
          ...saved.preloader,
          words: Array.isArray(saved.preloader?.words) && saved.preloader.words.length ? saved.preloader.words : defaultContent.preloader.words,
        },
        headings: { ...defaultContent.headings, ...saved.headings },
        projectsPage: { ...defaultContent.projectsPage, ...saved.projectsPage },
        contact: { ...defaultContent.contact, ...saved.contact },
        typography: { ...defaultContent.typography, ...saved.typography },
      };
    }
  } catch { /* The defaults keep the first preview resilient while D1 initializes. */ }
  return defaultContent;
}

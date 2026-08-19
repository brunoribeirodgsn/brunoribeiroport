import type { IconType } from "react-icons";
import { DiPhotoshop, DiIllustrator } from "react-icons/di";
import {
  SiFigma, SiFramer, SiGit, SiGithub, SiHtml5, SiJavascript,
  SiNextdotjs, SiNodedotjs, SiReact, SiSass, SiTailwindcss, SiTypescript,
  SiVercel, SiWebflow, SiWordpress,
} from "react-icons/si";
import {
  TbBrandAdobeAfterEffect, TbBrandAdobeIndesign, TbBrandAdobePremiere,
  TbBrandAdobeXd, TbBrandCss3, TbPalette, TbPhotoEdit,
} from "react-icons/tb";

export type ToolDefinition = { name: string; short: string; icon: IconType };

export const toolCatalog: ToolDefinition[] = [
  { name: "Photoshop", short: "Ps", icon: DiPhotoshop },
  { name: "Illustrator", short: "Ai", icon: DiIllustrator },
  { name: "InDesign", short: "Id", icon: TbBrandAdobeIndesign },
  { name: "Lightroom", short: "Lr", icon: TbPhotoEdit },
  { name: "Premiere Pro", short: "Pr", icon: TbBrandAdobePremiere },
  { name: "After Effects", short: "Ae", icon: TbBrandAdobeAfterEffect },
  { name: "Figma", short: "Fg", icon: SiFigma },
  { name: "Adobe XD", short: "Xd", icon: TbBrandAdobeXd },
  { name: "Canva", short: "Cv", icon: TbPalette },
  { name: "Webflow", short: "Wf", icon: SiWebflow },
  { name: "Framer", short: "Fr", icon: SiFramer },
  { name: "WordPress", short: "Wp", icon: SiWordpress },
  { name: "React", short: "Re", icon: SiReact },
  { name: "Next.js", short: "Nx", icon: SiNextdotjs },
  { name: "TypeScript", short: "Ts", icon: SiTypescript },
  { name: "JavaScript", short: "Js", icon: SiJavascript },
  { name: "HTML5", short: "H5", icon: SiHtml5 },
  { name: "CSS3", short: "C3", icon: TbBrandCss3 },
  { name: "Sass", short: "Sa", icon: SiSass },
  { name: "Tailwind CSS", short: "Tw", icon: SiTailwindcss },
  { name: "Node.js", short: "Nd", icon: SiNodedotjs },
  { name: "Git", short: "Gt", icon: SiGit },
  { name: "GitHub", short: "Gh", icon: SiGithub },
  { name: "Vercel", short: "Ve", icon: SiVercel },
];

const aliases: Record<string, string> = {
  ps: "Photoshop", ai: "Illustrator", xd: "Adobe XD", photoshop: "Photoshop",
  illustrator: "Illustrator", "adobe xd": "Adobe XD", typescript: "TypeScript",
  javascript: "JavaScript", "next.js": "Next.js", nextjs: "Next.js",
};

export function normalizeToolName(value: string) {
  const clean = value.trim();
  return aliases[clean.toLowerCase()] ?? clean;
}

export function getToolDefinition(value: string) {
  const name = normalizeToolName(value);
  return toolCatalog.find((tool) => tool.name.toLowerCase() === name.toLowerCase());
}

export function ToolLogo({ name, size = 26 }: { name: string; size?: number }) {
  const tool = getToolDefinition(name);
  if (!tool) return <span className="tool-fallback" aria-hidden="true">{name.slice(0, 2)}</span>;
  const Icon = tool.icon;
  return <Icon size={size} aria-hidden="true" />;
}

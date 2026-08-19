import type { Typography } from "./content";

export const fontOptions = [
  { label: "Moderna — Segoe UI", value: "Segoe UI, system-ui, sans-serif" },
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Trebuchet MS", value: "Trebuchet MS, Arial, sans-serif" },
  { label: "Georgia", value: "Georgia, Times New Roman, serif" },
  { label: "Times New Roman", value: "Times New Roman, Times, serif" },
  { label: "Courier New", value: "Courier New, monospace" },
  { label: "Impact", value: "Impact, Haettenschweiler, sans-serif" },
];

export function typographyVariables(typography: Typography) {
  return {
    "--title-font": typography.titleFont,
    "--subtitle-font": typography.subtitleFont,
    "--body-font": typography.bodyFont,
    "--hero-title-size": `${typography.heroTitleSize}px`,
    "--section-title-size": `${typography.sectionTitleSize}px`,
    "--card-title-size": `${typography.cardTitleSize}px`,
    "--subtitle-size": `${typography.subtitleSize}px`,
    "--body-size": `${typography.bodySize}px`,
  };
}

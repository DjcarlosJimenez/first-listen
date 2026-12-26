import type { DjCarlosSeason } from "./dj-carlos-seasonal";

export type DjCarlosVideoGreeting = {
  id: string;
  artist: string;
  coverUrl: string;
  link: string;
  platform: "YouTube";
  title: string;
  label: string;
};

function youtubeGreeting(id: string, title: string, label: string): DjCarlosVideoGreeting {
  return {
    id,
    artist: "DJ Carlos Jimenez",
    coverUrl: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
    link: `https://www.youtube.com/watch?v=${id}`,
    platform: "YouTube",
    title,
    label,
  };
}

const christmas = youtubeGreeting("dsYGH3dgoTE", "¡Feliz Navidad y Próspero Año Nuevo!", "Saludo navideño");
const newYear = youtubeGreeting("95CcQd92Cn4", "¡Feliz Año Nuevo 2027!", "Saludo de Año Nuevo");

export function djCarlosVideoGreeting(theme: DjCarlosSeason, enabled: boolean, year: number) {
  if (!enabled) return null;
  if (theme === "navidad") return christmas;
  if (theme === "ano-nuevo" && year === 2027) return newYear;
  return null;
}

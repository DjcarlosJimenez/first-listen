export const djCarlosCommercialIdentity = {
  artist: "DJ Carlos Jiménez™",
  composer: "DJ Carlos Jiménez Compositor™",
  signature: "¡Así Nomás!™",
  owner: "Juan Carlos Jimenez Ruiz",
  symbol: "™",
} as const;

const copyrightYear = new Intl.DateTimeFormat("es", {
  timeZone: "America/Chicago",
  year: "numeric",
});

export function djCarlosCopyrightYear(now = new Date()) {
  return copyrightYear.format(now);
}

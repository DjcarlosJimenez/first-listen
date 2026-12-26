export const djCarlosSeasons = {
  navidad: "Navidad",
  "ano-nuevo": "Año Nuevo",
  aniversario: "Aniversario o evento especial",
  original: "Diseño original",
} as const;

export type DjCarlosSeason = keyof typeof djCarlosSeasons;
export type EditableDjCarlosSeason = Exclude<DjCarlosSeason, "original">;
export const djCarlosSeasonImageMaxMb = 4;

export type DjCarlosSeasonAppearance = {
  theme: DjCarlosSeason;
  art: Partial<Record<EditableDjCarlosSeason, string>>;
  fireworks: boolean;
  newYear: number;
  newYearGreeting: boolean;
  snow: boolean;
  greeting: boolean;
  start: string;
  end: string;
};

export const defaultDjCarlosSeasonAppearance: DjCarlosSeasonAppearance = {
  theme: "navidad",
  art: {},
  fireworks: true,
  newYear: 2027,
  newYearGreeting: true,
  snow: true,
  greeting: true,
  start: "2026-11-29",
  end: "2027-01-06",
};

export function djCarlosNewYearSchedule(year: number) {
  return { start: `${year - 1}-12-26`, end: `${year}-01-07` };
}

export function isDjCarlosNewYear(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 2027 && value <= 9999;
}

export function djCarlosSeasonLogo(theme: DjCarlosSeason, appearance: DjCarlosSeasonAppearance, tv = false) {
  if (theme === "original") return undefined;
  const custom = appearance.art[theme];
  if (custom) return custom;
  if (theme === "navidad") {
    return tv ? "/artist/dj-carlos-jimenez/navidad/logo-trineo-tv-v1.webp" : "/artist/dj-carlos-jimenez/navidad/logo-trineo.webp";
  }
  if (theme === "ano-nuevo") {
    return tv ? "/artist/dj-carlos-jimenez/ano-nuevo/logo-2027-tv-v1.png" : "/artist/dj-carlos-jimenez/ano-nuevo/logo-2027-v1.webp";
  }
}

export function djCarlosNewYearRemaining(now: number, year = defaultDjCarlosSeasonAppearance.newYear) {
  const midnight = Date.parse(`${year}-01-01T00:00:00-06:00`);
  const total = Math.max(0, Math.ceil((midnight - now) / 1000));
  return {
    total,
    days: Math.floor(total / 86400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  };
}

export function djCarlosSeasonFromQuery(value: string | string[] | undefined) {
  return typeof value === "string" && Object.hasOwn(djCarlosSeasons, value)
    ? (value as DjCarlosSeason)
    : null;
}

export function djCarlosLocalDay(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function seasonIsScheduledFor(day: string, start: string, end: string) {
  return Boolean(day && (start || end) && (!start || day >= start) && (!end || day <= end));
}

function cleanScheduleDate(value: unknown, fallback: string) {
  if (value === "") return "";
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? value
    : fallback;
}

function normalizeSeasonArt(value: unknown): DjCarlosSeasonAppearance["art"] {
  const art: DjCarlosSeasonAppearance["art"] = {};
  if (!value || typeof value !== "object") return art;
  for (const theme of ["navidad", "ano-nuevo", "aniversario"] as const) {
    const candidate = (value as Record<string, unknown>)[theme];
    if (typeof candidate !== "string" || candidate.length > 500) continue;
    try {
      const url = new URL(candidate);
      if (
        url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash &&
        /^\/storage\/v1\/object\/public\/dj-carlos-page-assets\/seasons\/image-[\da-f-]+\.(?:png|jpg)$/.test(url.pathname)
      ) {
        art[theme] = url.href;
      }
    } catch {
      continue;
    }
  }
  return art;
}

export function normalizeDjCarlosSeasonAppearance(
  value: unknown,
  fallback = defaultDjCarlosSeasonAppearance,
): DjCarlosSeasonAppearance {
  if (!value || typeof value !== "object") return fallback;
  const stored = value as Record<string, unknown>;
  return {
    theme: (typeof stored.theme === "string" && djCarlosSeasonFromQuery(stored.theme)) || fallback.theme,
    art: normalizeSeasonArt(stored.art ?? fallback.art),
    fireworks: typeof stored.fireworks === "boolean" ? stored.fireworks : fallback.fireworks,
    newYear: isDjCarlosNewYear(stored.newYear) ? stored.newYear : fallback.newYear,
    newYearGreeting: typeof stored.newYearGreeting === "boolean" ? stored.newYearGreeting : fallback.newYearGreeting,
    snow: typeof stored.snow === "boolean" ? stored.snow : fallback.snow,
    greeting: typeof stored.greeting === "boolean" ? stored.greeting : fallback.greeting,
    start: cleanScheduleDate(stored.start, fallback.start),
    end: cleanScheduleDate(stored.end, fallback.end),
  };
}

export function activeDjCarlosSeason(appearance: DjCarlosSeasonAppearance, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const day = ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
  if (
    appearance.theme === "navidad" &&
    appearance.start === defaultDjCarlosSeasonAppearance.start &&
    appearance.end === defaultDjCarlosSeasonAppearance.end
  ) {
    // Roll over the legacy schedule already published for December 2026.
    const { start, end } = djCarlosNewYearSchedule(2027);
    if (seasonIsScheduledFor(day, start, end)) return "ano-nuevo";
  }
  if (!appearance.start && !appearance.end) return appearance.theme;
  return seasonIsScheduledFor(day, appearance.start, appearance.end) ? appearance.theme : "original";
}

export function isDjCarlosSeasonRangeValid({ theme, start, end }: DjCarlosSeasonAppearance) {
  return theme === "original" || !start || !end || start <= end;
}

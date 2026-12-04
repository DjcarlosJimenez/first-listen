export const djCarlosSeasons = {
  navidad: "Navidad",
  aniversario: "Aniversario o evento especial",
  original: "Diseño original",
} as const;

export type DjCarlosSeason = keyof typeof djCarlosSeasons;

export type DjCarlosSeasonAppearance = {
  theme: DjCarlosSeason;
  snow: boolean;
  greeting: boolean;
  start: string;
  end: string;
};

export const defaultDjCarlosSeasonAppearance: DjCarlosSeasonAppearance = {
  theme: "navidad",
  snow: true,
  greeting: true,
  start: "2026-11-29",
  end: "2027-01-06",
};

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

export function normalizeDjCarlosSeasonAppearance(
  value: unknown,
  fallback = defaultDjCarlosSeasonAppearance,
): DjCarlosSeasonAppearance {
  if (!value || typeof value !== "object") return fallback;
  const stored = value as Record<string, unknown>;
  return {
    theme: (typeof stored.theme === "string" && djCarlosSeasonFromQuery(stored.theme)) || fallback.theme,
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
  if (!appearance.start && !appearance.end) return appearance.theme;
  return seasonIsScheduledFor(day, appearance.start, appearance.end) ? appearance.theme : "original";
}

export function isDjCarlosSeasonRangeValid({ theme, start, end }: DjCarlosSeasonAppearance) {
  return theme === "original" || !start || !end || start <= end;
}

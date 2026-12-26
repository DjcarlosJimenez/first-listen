import {
  normalizeArtistPlatformLinks,
  VERSE_WIDE_SOUND_URL,
  type ArtistPlatformLinks,
} from "@/lib/artist-link-hub";
import {
  defaultDjCarlosSeasonAppearance,
  normalizeDjCarlosSeasonAppearance,
  type DjCarlosSeasonAppearance,
} from "@/lib/dj-carlos-seasonal";

const DJ_CARLOS_LEGACY_LOGO_URL =
  "/artist/dj-carlos-jimenez/logo.png";
export const DJ_CARLOS_LOGO_URL =
  `${DJ_CARLOS_LEGACY_LOGO_URL}?v=blue-20261111`;
export const DJ_CARLOS_PORTRAIT_URL =
  "/artist/dj-carlos-jimenez/portrait.png";
export const DJ_CARLOS_PAGE_STORAGE_KEY =
  "first-listen:dj-carlos-jimenez-page-v2";
export const DJ_CARLOS_DEFAULT_RHYTHM = "Cumbia Sonidera";
export const DJ_CARLOS_DEFAULT_RHYTHMS = [
  DJ_CARLOS_DEFAULT_RHYTHM,
  "Regional mexicano",
  "Romantica",
  "Bachata",
  "Pop",
  "Rock",
  "Tribal",
  "Pop Rock",
  "Reggaeton",
  "Hip Hop",
  "Hip Hop Mexicano",
  "Merengue",
  "Chilenas Zapateadas",
  "Video musical",
] as const;
export const DJ_CARLOS_PREVIEW_CLIP_MAX_MB = 4;
export const DJ_CARLOS_PREVIEW_CLIP_MAX_SECONDS = 30;

export type DjCarlosTrackSection = "album" | "top-ten" | "official-video";
export type DjCarlosPlayablePlatform = "YouTube" | "YouTube Music";
export type DjCarlosVideoSortMode = "official" | "popular";

export type DjCarlosVideoPlayCount = {
  recent: number;
  total: number;
};

export type DjCarlosVideoPlayCounts = Record<string, DjCarlosVideoPlayCount>;

export type DjCarlosTrack = {
  albumId?: string;
  id: string;
  artist: string;
  badge: string;
  coverUrl: string;
  link: string;
  mood: string;
  platform: DjCarlosPlayablePlatform;
  release: string;
  section: DjCarlosTrackSection;
  subtitle: string;
  title: string;
};

export type DjCarlosAlbum = {
  id: string;
  slug: string;
  badge: string;
  coverUrl: string;
  description: string;
  link: string;
  mood: string;
  subtitle: string;
  title: string;
};

export type DjCarlosCompilationTrack = {
  id: string;
  link: string;
  mood: string;
  title: string;
};

export type DjCarlosCompilation = {
  coverUrl: string;
  description: string;
  enabled: boolean;
  id: string;
  link: string;
  mood: string;
  title: string;
  tracks: DjCarlosCompilationTrack[];
};

export type DjCarlosUpcomingReactionKey = "waiting" | "video" | "favorite";

export type DjCarlosUpcomingSignals = {
  followers: number;
  reactions: Record<DjCarlosUpcomingReactionKey, number>;
};

export type DjCarlosUpcomingPreviewClip = {
  durationSeconds: number;
  enabled: boolean;
  id: string;
  storagePath: string;
  title: string;
  uploadedAt: string;
};

export type DjCarlosUpcomingRelease = {
  enabled: boolean;
  badge: string;
  coverUrl: string;
  hidePreviewClipsWhenAvailable: boolean;
  note: string;
  previewClips: DjCarlosUpcomingPreviewClip[];
  showPreviewClips: boolean;
  signals: DjCarlosUpcomingSignals;
  status: string;
  title: string;
  tracks: string[];
};

export type DjCarlosIdentity = {
  logoUrl: string;
  portraitUrl: string;
  showPortrait: boolean;
};

export type DjCarlosPrimaryPlaybackMode =
  | "album"
  | "album-selection"
  | "top-ten"
  | "compilation"
  | "custom";

export type DjCarlosPrimaryPlayback = {
  mode: DjCarlosPrimaryPlaybackMode;
  sourceId: string;
  startTrackId: string;
  trackIds: string[];
};

export type DjCarlosPageConfig = {
  album: DjCarlosAlbum;
  albums: DjCarlosAlbum[];
  compilations: DjCarlosCompilation[];
  identity: DjCarlosIdentity;
  platformLinks: ArtistPlatformLinks;
  primaryPlayback: DjCarlosPrimaryPlayback;
  rhythms: string[];
  seasonalAppearance: DjCarlosSeasonAppearance;
  tracks: DjCarlosTrack[];
  upcomingRelease: DjCarlosUpcomingRelease;
  updatedAt: string;
};

function cleanDjCarlosVideoPlayNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;
}

export function normalizeDjCarlosVideoPlayCounts(
  value: unknown,
): DjCarlosVideoPlayCounts {
  if (!value || typeof value !== "object") return {};

  return Object.entries(value as Record<string, unknown>).reduce<DjCarlosVideoPlayCounts>(
    (counts, [trackId, rawCount]) => {
      if (!trackId.trim() || !rawCount || typeof rawCount !== "object") {
        return counts;
      }
      const count = rawCount as Record<string, unknown>;
      counts[trackId] = {
        recent: cleanDjCarlosVideoPlayNumber(count.recent),
        total: cleanDjCarlosVideoPlayNumber(count.total),
      };
      return counts;
    },
    {},
  );
}

export function sortDjCarlosOfficialVideos(
  tracks: readonly DjCarlosTrack[],
  counts: DjCarlosVideoPlayCounts,
  mode: DjCarlosVideoSortMode,
) {
  if (mode === "official") return [...tracks];

  return tracks
    .map((track, index) => ({ index, track }))
    .sort((left, right) => {
      const leftCount = counts[left.track.id] ?? { recent: 0, total: 0 };
      const rightCount = counts[right.track.id] ?? { recent: 0, total: 0 };
      return (
        rightCount.recent - leftCount.recent ||
        rightCount.total - leftCount.total ||
        left.index - right.index
      );
    })
    .map(({ track }) => track);
}

type DefaultSongSeed = {
  id: string;
  link: string;
  mood: string;
  platform?: DjCarlosPlayablePlatform;
  subtitle: string;
  title: string;
};

const DJ_CARLOS_PLACEHOLDER_RHYTHMS = new Set(["", "album", "dj carlos"]);

export function djCarlosRhythmKey(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function isDjCarlosPlaceholderRhythm(value: unknown) {
  if (typeof value !== "string") return true;
  return DJ_CARLOS_PLACEHOLDER_RHYTHMS.has(djCarlosRhythmKey(value));
}

export function normalizeDjCarlosRhythm(
  value: unknown,
  fallback = DJ_CARLOS_DEFAULT_RHYTHM,
) {
  const fallbackText =
    typeof fallback === "string" && fallback.trim()
      ? fallback.trim().replace(/\s+/g, " ")
      : DJ_CARLOS_DEFAULT_RHYTHM;
  const safeFallback = isDjCarlosPlaceholderRhythm(fallbackText)
    ? DJ_CARLOS_DEFAULT_RHYTHM
    : fallbackText;

  if (typeof value !== "string") return safeFallback;

  const text = value.trim().replace(/\s+/g, " ");
  return isDjCarlosPlaceholderRhythm(text) ? safeFallback : text;
}

export function sameDjCarlosRhythm(left: string, right: string) {
  return djCarlosRhythmKey(left) === djCarlosRhythmKey(right);
}

export function uniqueDjCarlosRhythms(
  values: readonly unknown[],
  fallback: readonly string[] = [],
) {
  const rhythms: string[] = [];
  const keys = new Set<string>();

  values.forEach((value) => {
    if (isDjCarlosPlaceholderRhythm(value)) return;
    const rhythm = normalizeDjCarlosRhythm(value);
    const key = djCarlosRhythmKey(rhythm);
    if (keys.has(key)) return;
    keys.add(key);
    rhythms.push(rhythm);
  });

  if (rhythms.length) return rhythms;
  return fallback.map((rhythm) => normalizeDjCarlosRhythm(rhythm));
}

export function mergeDjCarlosRhythms(...groups: Array<readonly unknown[]>) {
  const values: unknown[] = [];
  groups.forEach((group) => {
    group.forEach((value) => values.push(value));
  });
  return uniqueDjCarlosRhythms(values, DJ_CARLOS_DEFAULT_RHYTHMS);
}

export const defaultDjCarlosAlbum: DjCarlosAlbum = {
  id: "sonidero-2027",
  slug: "sonidero-2027",
  badge: "Nuevo album",
  coverUrl: DJ_CARLOS_LOGO_URL,
  description:
    "Cumbia sonidera con identidad de DJ, compositor y pista: una entrada directa para que el publico llegue a reproducir sin friccion.",
  link: "https://music.youtube.com/watch?v=EUUVIce6lO0",
  mood: DJ_CARLOS_DEFAULT_RHYTHM,
  subtitle:
    "Reproductor arriba, album en orden y videos oficiales en una pagina propia.",
  title: "SONIDERO 2027",
};

export function slugifyDjCarlosAlbumTitle(
  title: string,
  fallback = "album",
) {
  const slug = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);

  return slug || fallback;
}

export function getDjCarlosYouTubeVideoId(link: string) {
  try {
    const url = new URL(link.trim());
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const pathParts = url.pathname.split("/").filter(Boolean);
    let videoId: string | null = null;

    if (host === "youtu.be") {
      videoId = pathParts[0] ?? null;
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com"
    ) {
      if (url.pathname === "/watch") {
        videoId = url.searchParams.get("v");
      } else if (pathParts[0] === "shorts" || pathParts[0] === "embed") {
        videoId = pathParts[1] ?? null;
      }
    }

    if (!videoId || !/^[A-Za-z0-9_-]{6,}$/.test(videoId)) return null;
    return videoId;
  } catch {
    return null;
  }
}

export function getDjCarlosTrackThumbnail(link: string) {
  const videoId = getDjCarlosYouTubeVideoId(link);
  return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
}

function fallbackTrack({
  albumId,
  badge = "Top Ten",
  coverUrl,
  id,
  link,
  mood = DJ_CARLOS_DEFAULT_RHYTHM,
  platform = "YouTube",
  release = "Destacadas por First Listen",
  section = "top-ten",
  subtitle,
  title,
}: {
  albumId?: string;
  badge?: string;
  coverUrl?: string;
  id: string;
  link: string;
  mood?: string;
  platform?: DjCarlosPlayablePlatform;
  release?: string;
  section?: DjCarlosTrackSection;
  subtitle: string;
  title: string;
}): DjCarlosTrack {
  return {
    albumId,
    id,
    artist: "DJ Carlos Jimenez Compositor",
    badge,
    coverUrl: cleanDjCarlosImageUrl(
      coverUrl,
      getDjCarlosTrackThumbnail(link) ?? DJ_CARLOS_LOGO_URL,
    ),
    link,
    mood,
    platform,
    release,
    section,
    subtitle,
    title,
  };
}

const defaultSongSeeds: DefaultSongSeed[] = [
  {
    id: "sin-ti-2026",
    link: "https://music.youtube.com/watch?v=EUUVIce6lO0",
    mood: "Cumbia Sonidera",
    platform: "YouTube Music" as const,
    subtitle: "Destacada por First Listen",
    title: "Sin Ti (Cumbia Sonidera ver 2026)",
  },
  {
    id: "si-ya-te-vas",
    link: "https://www.youtube.com/watch?v=cZ4JIjUWCFo",
    mood: "Regional mexicano",
    subtitle: "YouTube / tema sugerido",
    title: "Si Ya Te Vas",
  },
  {
    id: "no-me-mires-asi",
    link: "https://www.youtube.com/watch?v=Tl1YrfQ9bkY",
    mood: "Cumbia Sonidera",
    subtitle: "YouTube / tema sugerido",
    title: "No Me Mires Asi",
  },
  {
    id: "llegaste-tu",
    link: "https://www.youtube.com/watch?v=QmpcSnVm1gA",
    mood: "Romantica",
    subtitle: "YouTube / tema sugerido",
    title: "Llegaste Tu",
  },
  {
    id: "ya-te-vieron",
    link: "https://www.youtube.com/watch?v=JIVvsdGmmX0",
    mood: "Cumbia Sonidera",
    subtitle: "YouTube / tema sugerido",
    title: "Ya Te Vieron",
  },
  {
    id: "te-amo-ya-no-dice-nada",
    link: "https://www.youtube.com/watch?v=MVql92agP5w",
    mood: "Romantica",
    subtitle: "YouTube / tema sugerido",
    title: "Te Amo Ya No Dice Nada",
  },
  {
    id: "que-mala-costumbre",
    link: "https://www.youtube.com/watch?v=Bw4WHeM9Q7I",
    mood: "Cumbia Sonidera",
    subtitle: "YouTube / tema sugerido",
    title: "Que Mala Costumbre",
  },
  {
    id: "soy-de-puebla",
    link: "https://www.youtube.com/watch?v=slnqptPrwdc",
    mood: "Cumbia Sonidera",
    subtitle: "YouTube / tema sugerido",
    title: "Soy De Puebla",
  },
  {
    id: "todo-lo-que-no-te-dije",
    link: "https://www.youtube.com/watch?v=eDPD3kpQsEc",
    mood: "Regional mexicano",
    subtitle: "YouTube / tema sugerido",
    title: "Todo Lo Que No Te Dije",
  },
  {
    id: "ya-ando-con-otra",
    link: "https://www.youtube.com/watch?v=QAabrqX7XjM",
    mood: "Regional mexicano",
    subtitle: "YouTube / tema sugerido",
    title: "Ya Ando Con Otra",
  },
];

const defaultAlbumTracks = defaultSongSeeds.map((song) =>
  fallbackTrack({
    albumId: defaultDjCarlosAlbum.id,
    badge: "Album",
    id: `dj-carlos-album-${song.id}`,
    link: song.link,
    mood: song.mood,
    platform: song.platform ?? "YouTube",
    release: defaultDjCarlosAlbum.title,
    section: "album",
    subtitle: defaultDjCarlosAlbum.title,
    title: song.title,
  }),
);

const defaultTopTenTracks = defaultSongSeeds.map((song, index) =>
  fallbackTrack({
    badge: index === 0 ? "Album Focus" : "Top Ten",
    id: `dj-carlos-top-ten-${song.id}`,
    link: song.link,
    mood: song.mood,
    platform: song.platform ?? "YouTube",
    release: "Destacadas por First Listen",
    section: "top-ten",
    subtitle: song.subtitle,
    title: song.title,
  }),
);

export const defaultDjCarlosTracks: DjCarlosTrack[] = [
  ...defaultAlbumTracks,
  ...defaultTopTenTracks,
  fallbackTrack({
    badge: "YouTube",
    id: "dj-carlos-sin-ti-video",
    link: "https://www.youtube.com/watch?v=EUUVIce6lO0",
    mood: "Video musical",
    section: "official-video",
    subtitle: "Video en YouTube",
    title: "Sin Ti",
  }),
  fallbackTrack({
    badge: "YouTube",
    id: "dj-carlos-siempre-sales-tarde-remix",
    link: "https://www.youtube.com/watch?v=iT1GFIgKHmk",
    mood: "Video musical",
    section: "official-video",
    subtitle: "Video en YouTube",
    title: "Siempre Sales Tarde (Remix)",
  }),
  fallbackTrack({
    badge: "YouTube",
    id: "dj-carlos-a-la-madre",
    link: "https://www.youtube.com/watch?v=Bclyd0X4-lM",
    mood: "Video musical",
    section: "official-video",
    subtitle: "Video en YouTube",
    title: "A la Madre (Para Mama)",
  }),
];

export const defaultDjCarlosPageConfig: DjCarlosPageConfig = {
  album: defaultDjCarlosAlbum,
  albums: [defaultDjCarlosAlbum],
  compilations: [],
  identity: {
    logoUrl: DJ_CARLOS_LOGO_URL,
    portraitUrl: DJ_CARLOS_PORTRAIT_URL,
    showPortrait: true,
  },
  platformLinks: {
    youtube: "https://youtube.com/@djcarlosjimenezcompositor?si=pjvU6cB6AkYy36xM",
    youtubeMusic: "https://music.youtube.com/channel/UCzGw0GsXvnvHgCp5dOUIJIw?si=XyP3IMubJnDFlS2r",
    verseWideSound: VERSE_WIDE_SOUND_URL,
    appleMusic: "https://music.apple.com/us/artist/dj-carlos-jimenez-compositor/1761938673?ls",
    spotify: "https://open.spotify.com/artist/6I8mij2fpadReXuHJqw2tL?si=9vq19pajRhKRsm0a5prmKw&utm_source=copy-link",
    amazonMusic: "https://music.amazon.com/artists/B0DCN4QB9K?ref=dm_sh_jTgdUyUvrRxHkjgsSq0Q8Ew9s",
    tiktok: "https://www.tiktok.com/@carlosjimenezcompositor?_r=1&_t=ZP-9BM4KWvIWlz",
    instagram: "https://www.instagram.com/djcarlosjimenezastro?srtk=MTR0dW04dXRzbTZuZw==",
    lemon8: "https://v.lemon8-app.com/al/OgkMTdNeyQ",
    clapper: "https://clapperapp.com/carlosjimenezcompositor?is_invite=1&r=XoEp1k0YJW&c=in&m=co",
    facebook: "https://www.facebook.com/share/1N9cxnLB98/",
    facebookCommunityMessage: "Únete a mis más de 47 mil seguidores y contando.",
    facebookVerified: true,
    website: "",
    custom: [],
  },
  primaryPlayback: {
    mode: "album",
    sourceId: defaultDjCarlosAlbum.id,
    startTrackId: "",
    trackIds: [],
  },
  rhythms: [...DJ_CARLOS_DEFAULT_RHYTHMS],
  seasonalAppearance: defaultDjCarlosSeasonAppearance,
  tracks: defaultDjCarlosTracks,
  upcomingRelease: {
    badge: "Exclusivo aqui",
    coverUrl: DJ_CARLOS_LOGO_URL,
    enabled: true,
    hidePreviewClipsWhenAvailable: false,
    note:
      "Sigue el progreso del proximo album antes de que la musica salga oficialmente.",
    previewClips: [],
    showPreviewClips: true,
    signals: {
      followers: 0,
      reactions: {
        favorite: 0,
        video: 0,
        waiting: 0,
      },
    },
    status: "En preparacion",
    title: "Nuevo album en proceso",
    tracks: [
      "Titulo por confirmar",
      "Cumbia sonidera nueva",
      "Tema romantico",
      "Cancion para bailar",
    ],
  },
  updatedAt: "2026-09-02T00:00:00.000Z",
};

export function labelForDjCarlosTrackSection(section: DjCarlosTrackSection) {
  if (section === "album") return "Album";
  if (section === "official-video") return "Video Oficial";
  return "Top Ten";
}

export function sectionBadge(section: DjCarlosTrackSection) {
  if (section === "album") return "Album";
  if (section === "official-video") return "YouTube";
  return "Top Ten";
}

export function detectDjCarlosPlatform(link: string): DjCarlosPlayablePlatform {
  return link.includes("music.youtube.com") ? "YouTube Music" : "YouTube";
}

function cleanDjCarlosImageUrl(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  const imageUrl = value.trim();
  if (!imageUrl) return fallback;
  if (imageUrl.startsWith("data:")) return fallback;
  if (imageUrl.startsWith("/")) return imageUrl;
  try {
    const url = new URL(imageUrl);
    return url.protocol === "https:" ? imageUrl : fallback;
  } catch {
    return fallback;
  }
}

export function isPlayableDjCarlosLink(link: string) {
  try {
    const url = new URL(link.trim());
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const path = url.pathname.toLowerCase();
    const hasVideo = Boolean(url.searchParams.get("v"));
    const hasPlaylist = Boolean(url.searchParams.get("list"));

    if (host === "music.youtube.com") {
      return (path === "/watch" && (hasVideo || hasPlaylist)) || (path === "/playlist" && hasPlaylist);
    }
    if (host === "youtube.com" || host === "m.youtube.com") {
      return (
        (path === "/watch" && (hasVideo || hasPlaylist)) ||
        (path === "/playlist" && hasPlaylist) ||
        path.startsWith("/shorts/")
      );
    }
    return host === "youtu.be" && url.pathname.split("/").filter(Boolean).length === 1;
  } catch {
    return false;
  }
}

export function isDjCarlosTrack(value: unknown): value is DjCarlosTrack {
  if (!value || typeof value !== "object") return false;
  const track = value as Record<string, unknown>;
  return (
    typeof track.id === "string" &&
    typeof track.title === "string" &&
    typeof track.link === "string" &&
    (track.platform === "YouTube" || track.platform === "YouTube Music") &&
    (track.section === "album" ||
      track.section === "top-ten" ||
      track.section === "official-video")
  );
}

function cleanAlbum(value: unknown, fallback: DjCarlosAlbum): DjCarlosAlbum {
  if (!value || typeof value !== "object") return fallback;
  const album = value as Record<string, unknown>;
  const title =
    typeof album.title === "string" && album.title.trim()
      ? album.title.trim()
      : fallback.title;
  const fallbackSlug = fallback.slug || slugifyDjCarlosAlbumTitle(fallback.title);
  const idSource =
    typeof album.id === "string" && album.id.trim()
      ? album.id.trim()
      : fallback.id || fallbackSlug;
  const slugSource =
    typeof album.slug === "string" && album.slug.trim()
      ? album.slug.trim()
      : title;

  return {
    id: slugifyDjCarlosAlbumTitle(idSource, fallbackSlug),
    slug: slugifyDjCarlosAlbumTitle(slugSource, fallbackSlug),
    badge:
      typeof album.badge === "string" && album.badge.trim()
        ? album.badge.trim()
        : fallback.badge,
    coverUrl: cleanDjCarlosImageUrl(album.coverUrl, fallback.coverUrl),
    description:
      typeof album.description === "string" && album.description.trim()
        ? album.description.trim()
        : fallback.description,
    link:
      typeof album.link === "string"
        ? album.link.trim()
        : fallback.link,
    mood: normalizeDjCarlosRhythm(album.mood, fallback.mood),
    subtitle:
      typeof album.subtitle === "string" && album.subtitle.trim()
        ? album.subtitle.trim()
        : fallback.subtitle,
    title,
  };
}

function cleanCount(value: unknown) {
  const count = Number(value);
  if (!Number.isFinite(count) || count < 0) return 0;
  return Math.floor(count);
}

export function normalizeDjCarlosUpcomingSignals(
  value: unknown,
  fallback: DjCarlosUpcomingSignals =
    defaultDjCarlosPageConfig.upcomingRelease.signals,
): DjCarlosUpcomingSignals {
  const signals =
    value && typeof value === "object" ? value as Record<string, unknown> : {};
  const reactions =
    signals.reactions && typeof signals.reactions === "object"
      ? signals.reactions as Record<string, unknown>
      : {};

  return {
    followers: cleanCount(signals.followers ?? fallback.followers),
    reactions: {
      favorite: cleanCount(reactions.favorite ?? fallback.reactions.favorite),
      video: cleanCount(reactions.video ?? fallback.reactions.video),
      waiting: cleanCount(reactions.waiting ?? fallback.reactions.waiting),
    },
  };
}

function cleanUpcomingPreviewClips(
  value: unknown,
  fallback: DjCarlosUpcomingPreviewClip[] = [],
) {
  const rawClips = Array.isArray(value) ? value : fallback;
  const ids = new Set<string>();
  const titles = new Set<string>();

  return rawClips.reduce<DjCarlosUpcomingPreviewClip[]>((clips, rawClip) => {
    if (!rawClip || typeof rawClip !== "object") return clips;
    const clip = rawClip as Record<string, unknown>;
    const id = typeof clip.id === "string" ? clip.id.trim() : "";
    const title = typeof clip.title === "string" ? clip.title.trim() : "";
    const storagePath =
      typeof clip.storagePath === "string" ? clip.storagePath.trim() : "";
    const duration = Number(clip.durationSeconds);
    const titleKey = title.toLocaleLowerCase("es");

    if (
      !/^[a-zA-Z0-9_-]{8,80}$/.test(id) ||
      !title ||
      !storagePath.startsWith("previews/") ||
      storagePath.includes("..") ||
      !Number.isFinite(duration) ||
      duration <= 0 ||
      duration > DJ_CARLOS_PREVIEW_CLIP_MAX_SECONDS + 0.5 ||
      ids.has(id) ||
      titles.has(titleKey)
    ) {
      return clips;
    }

    ids.add(id);
    titles.add(titleKey);
    clips.push({
      durationSeconds: Math.min(
        DJ_CARLOS_PREVIEW_CLIP_MAX_SECONDS,
        Math.round(duration * 10) / 10,
      ),
      enabled: typeof clip.enabled === "boolean" ? clip.enabled : true,
      id,
      storagePath,
      title: title.slice(0, 160),
      uploadedAt:
        typeof clip.uploadedAt === "string" && clip.uploadedAt.trim()
          ? clip.uploadedAt
          : new Date(0).toISOString(),
    });
    return clips;
  }, []);
}

function cleanUpcomingRelease(
  value: unknown,
  fallback: DjCarlosUpcomingRelease,
): DjCarlosUpcomingRelease {
  const release =
    value && typeof value === "object" ? value as Record<string, unknown> : {};
  const hasTrackList = Array.isArray(release.tracks);
  const rawTracks: unknown[] = hasTrackList
    ? release.tracks as unknown[]
    : fallback.tracks;
  const tracks = rawTracks
    .map((track) => (typeof track === "string" ? track.trim() : ""))
    .filter(Boolean)
    .slice(0, 24);

  return {
    badge:
      typeof release.badge === "string" && release.badge.trim()
        ? release.badge.trim()
        : fallback.badge,
    coverUrl: cleanDjCarlosImageUrl(release.coverUrl, fallback.coverUrl),
    enabled:
      typeof release.enabled === "boolean"
        ? release.enabled
        : fallback.enabled,
    hidePreviewClipsWhenAvailable:
      typeof release.hidePreviewClipsWhenAvailable === "boolean"
        ? release.hidePreviewClipsWhenAvailable
        : fallback.hidePreviewClipsWhenAvailable,
    note:
      typeof release.note === "string" && release.note.trim()
        ? release.note.trim()
        : fallback.note,
    previewClips: cleanUpcomingPreviewClips(
      release.previewClips,
      fallback.previewClips,
    ),
    showPreviewClips:
      typeof release.showPreviewClips === "boolean"
        ? release.showPreviewClips
        : fallback.showPreviewClips,
    signals: normalizeDjCarlosUpcomingSignals(release.signals, fallback.signals),
    status:
      typeof release.status === "string" && release.status.trim()
        ? release.status.trim()
        : fallback.status,
    title:
      typeof release.title === "string" && release.title.trim()
        ? release.title.trim()
        : fallback.title,
    tracks: hasTrackList ? tracks : fallback.tracks,
  };
}

function cleanIdentity(
  value: unknown,
  fallback: DjCarlosIdentity,
): DjCarlosIdentity {
  const identity =
    value && typeof value === "object" ? value as Record<string, unknown> : {};
  const logoUrl = cleanDjCarlosImageUrl(identity.logoUrl, fallback.logoUrl);

  return {
    // The original bundled logo used this stable path. Give the replacement a
    // versioned URL so installed PWAs and long-lived browser caches cannot keep
    // showing the old artwork. Custom administrator uploads remain untouched.
    logoUrl:
      logoUrl === DJ_CARLOS_LEGACY_LOGO_URL
        ? DJ_CARLOS_LOGO_URL
        : logoUrl,
    portraitUrl: cleanDjCarlosImageUrl(
      identity.portraitUrl,
      fallback.portraitUrl,
    ),
    showPortrait:
      typeof identity.showPortrait === "boolean"
        ? identity.showPortrait
        : fallback.showPortrait,
  };
}

function cleanCompilations(
  value: unknown,
  fallback: DjCarlosCompilation[] = [],
) {
  const rawCompilations = Array.isArray(value) ? value : fallback;
  const usedIds = new Set<string>();

  return rawCompilations.reduce<DjCarlosCompilation[]>((items, rawItem, index) => {
    if (!rawItem || typeof rawItem !== "object") return items;
    const item = rawItem as Record<string, unknown>;
    const title = typeof item.title === "string" && item.title.trim()
      ? item.title.trim().slice(0, 120)
      : `Compilacion ${index + 1}`;
    const baseId = slugifyDjCarlosAlbumTitle(
      typeof item.id === "string" && item.id.trim() ? item.id : title,
      `compilacion-${index + 1}`,
    );
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);

    const rawTracks = Array.isArray(item.tracks) ? item.tracks : [];
    const usedTrackIds = new Set<string>();
    const tracks = rawTracks.reduce<DjCarlosCompilationTrack[]>(
      (trackItems, rawTrack, trackIndex) => {
        if (!rawTrack || typeof rawTrack !== "object") return trackItems;
        const track = rawTrack as Record<string, unknown>;
        const trackTitle =
          typeof track.title === "string" && track.title.trim()
            ? track.title.trim().slice(0, 160)
            : `Cancion ${trackIndex + 1}`;
        const baseTrackId = slugifyDjCarlosAlbumTitle(
          typeof track.id === "string" && track.id.trim()
            ? track.id
            : trackTitle,
          `cancion-${trackIndex + 1}`,
        );
        let trackId = baseTrackId;
        let trackSuffix = 2;
        while (usedTrackIds.has(trackId)) {
          trackId = `${baseTrackId}-${trackSuffix}`;
          trackSuffix += 1;
        }
        usedTrackIds.add(trackId);
        trackItems.push({
          id: trackId,
          link: typeof track.link === "string" ? track.link.trim() : "",
          mood: normalizeDjCarlosRhythm(
            track.mood,
            normalizeDjCarlosRhythm(item.mood, DJ_CARLOS_DEFAULT_RHYTHM),
          ),
          title: trackTitle,
        });
        return trackItems;
      },
      [],
    ).slice(0, 60);

    items.push({
      coverUrl: cleanDjCarlosImageUrl(item.coverUrl, DJ_CARLOS_LOGO_URL),
      description:
        typeof item.description === "string"
          ? item.description.trim().slice(0, 360)
          : "",
      enabled: typeof item.enabled === "boolean" ? item.enabled : true,
      id,
      link: typeof item.link === "string" ? item.link.trim() : "",
      mood: normalizeDjCarlosRhythm(item.mood, DJ_CARLOS_DEFAULT_RHYTHM),
      title,
      tracks,
    });
    return items;
  }, []).slice(0, 24);
}

function cleanPrimaryPlayback(
  value: unknown,
  fallback: DjCarlosPrimaryPlayback | undefined,
  albums: DjCarlosAlbum[],
  compilations: DjCarlosCompilation[],
  tracks: DjCarlosTrack[],
): DjCarlosPrimaryPlayback {
  const firstAlbum = albums[0];
  const defaultPlayback: DjCarlosPrimaryPlayback = {
    mode: "album",
    sourceId: firstAlbum?.id ?? "",
    startTrackId: "",
    trackIds: [],
  };
  const safeFallback = fallback ?? defaultPlayback;
  const playback =
    value && typeof value === "object"
      ? value as Record<string, unknown>
      : safeFallback as unknown as Record<string, unknown>;
  const requestedMode =
    typeof playback.mode === "string" ? playback.mode : safeFallback.mode;
  const mode: DjCarlosPrimaryPlaybackMode = (
    requestedMode === "album" ||
    requestedMode === "album-selection" ||
    requestedMode === "top-ten" ||
    requestedMode === "compilation" ||
    requestedMode === "custom"
  )
    ? requestedMode
    : "album";
  const requestedSourceId =
    typeof playback.sourceId === "string" ? playback.sourceId.trim() : "";
  const fallbackSourceId = safeFallback.sourceId?.trim() ?? "";
  const rawTrackIds = Array.isArray(playback.trackIds)
    ? playback.trackIds
    : safeFallback.trackIds;
  const requestedTrackIds = Array.from(new Set(
    rawTrackIds
      .map((trackId) => typeof trackId === "string" ? trackId.trim() : "")
      .filter(Boolean),
  ));
  const requestedStartTrackId =
    typeof playback.startTrackId === "string"
      ? playback.startTrackId.trim()
      : "";

  if (mode === "compilation") {
    const source =
      compilations.find((item) => item.id === requestedSourceId) ??
      compilations.find((item) => item.id === fallbackSourceId) ??
      compilations[0];
    if (!source) return defaultPlayback;
    const sourceTrackIds = new Set(source.tracks.map((track) => track.id));
    return {
      mode,
      sourceId: source.id,
      startTrackId: sourceTrackIds.has(requestedStartTrackId)
        ? requestedStartTrackId
        : "",
      trackIds: [],
    };
  }

  if (mode === "top-ten") {
    const topTenIds = new Set(
      tracks
        .filter((track) => track.section === "top-ten")
        .map((track) => track.id),
    );
    return {
      mode,
      sourceId: "",
      startTrackId: topTenIds.has(requestedStartTrackId)
        ? requestedStartTrackId
        : "",
      trackIds: [],
    };
  }

  if (mode === "custom") {
    const eligibleIds = new Set(
      tracks
        .filter((track) => track.section === "album" || track.section === "top-ten")
        .map((track) => track.id),
    );
    const trackIds = requestedTrackIds.filter((trackId) => eligibleIds.has(trackId));
    return {
      mode,
      sourceId: "",
      startTrackId: trackIds.includes(requestedStartTrackId)
        ? requestedStartTrackId
        : "",
      trackIds,
    };
  }

  const source =
    albums.find((item) => item.id === requestedSourceId) ??
    albums.find((item) => item.id === fallbackSourceId) ??
    firstAlbum;
  const sourceId = source?.id ?? "";
  const sourceTrackIds = new Set(
    tracks
      .filter(
        (track) => track.section === "album" && track.albumId === sourceId,
      )
      .map((track) => track.id),
  );

  if (mode === "album-selection") {
    const trackIds = requestedTrackIds.filter((trackId) => sourceTrackIds.has(trackId));
    return {
      mode,
      sourceId,
      startTrackId: trackIds.includes(requestedStartTrackId)
        ? requestedStartTrackId
        : "",
      trackIds,
    };
  }

  return {
    mode: "album",
    sourceId,
    startTrackId: sourceTrackIds.has(requestedStartTrackId)
      ? requestedStartTrackId
      : "",
    trackIds: [],
  };
}

function uniqueAlbumSlug(baseSlug: string, usedSlugs: Set<string>) {
  let slug = baseSlug;
  let index = 2;
  while (usedSlugs.has(slug)) {
    slug = `${baseSlug}-${index}`;
    index += 1;
  }
  usedSlugs.add(slug);
  return slug;
}

function uniqueAlbumId(baseId: string, usedIds: Set<string>) {
  let id = baseId;
  let index = 2;
  while (usedIds.has(id)) {
    id = `${baseId}-${index}`;
    index += 1;
  }
  usedIds.add(id);
  return id;
}

function normalizeAlbums(
  config: Record<string, unknown>,
  fallback: DjCarlosPageConfig,
) {
  const fallbackAlbums = Array.isArray(fallback.albums) && fallback.albums.length
    ? fallback.albums
    : [fallback.album];
  const sourceAlbums =
    Array.isArray(config.albums) && config.albums.length
      ? config.albums
      : config.album
        ? [config.album]
        : fallbackAlbums;
  const usedIds = new Set<string>();
  const usedSlugs = new Set<string>();
  const albums = sourceAlbums
    .map((album, index) =>
      cleanAlbum(
        album,
        fallbackAlbums[index] ??
          {
            ...fallback.album,
            id: `album-${index + 1}`,
            slug: `album-${index + 1}`,
          },
      ),
    )
    .map((album) => {
      const id = uniqueAlbumId(album.id, usedIds);
      const slug = uniqueAlbumSlug(album.slug, usedSlugs);
      return { ...album, id, slug };
    });

  return albums.length ? albums : fallbackAlbums;
}

function cleanTrack(
  track: DjCarlosTrack,
  fallbackCoverUrl: string,
  albumId?: string,
  fallbackMood = DJ_CARLOS_DEFAULT_RHYTHM,
): DjCarlosTrack {
  const thumbnailUrl = getDjCarlosTrackThumbnail(track.link);
  const sectionFallbackMood =
    track.section === "official-video" ? "Video musical" : fallbackMood;
  return {
    ...track,
    albumId: track.section === "album" ? albumId : undefined,
    coverUrl: thumbnailUrl ?? cleanDjCarlosImageUrl(track.coverUrl, fallbackCoverUrl),
    mood: normalizeDjCarlosRhythm(track.mood, sectionFallbackMood),
    platform:
      track.section === "official-video"
        ? "YouTube"
        : detectDjCarlosPlatform(track.link),
  };
}

export function normalizeDjCarlosPageConfig(
  value: unknown,
  fallback: DjCarlosPageConfig = defaultDjCarlosPageConfig,
): DjCarlosPageConfig {
  if (!value || typeof value !== "object") return fallback;
  const config = value as Record<string, unknown>;
  const albums = normalizeAlbums(config, fallback);
  const primaryAlbum = albums[0] ?? fallback.album;
  const albumIds = new Set(albums.map((album) => album.id));
  const rawTracks = Array.isArray(config.tracks)
    ? config.tracks.filter(isDjCarlosTrack)
    : fallback.tracks;
  const tracks = rawTracks.map((track) => {
    const requestedAlbumId =
      typeof track.albumId === "string" && track.albumId.trim()
        ? track.albumId.trim()
        : primaryAlbum.id;
    const albumId = albumIds.has(requestedAlbumId)
      ? requestedAlbumId
      : primaryAlbum.id;
    const album = albums.find((item) => item.id === albumId) ?? primaryAlbum;
    return cleanTrack(track, album.coverUrl, albumId, album.mood);
  });
  const safeTracks = tracks.length ? tracks : fallback.tracks;
  const compilations = cleanCompilations(
    config.compilations,
    fallback.compilations,
  );
  const incomingRhythms = Array.isArray(config.rhythms)
    ? config.rhythms
    : fallback.rhythms;
  const rhythms = mergeDjCarlosRhythms(
    fallback.rhythms,
    incomingRhythms,
    albums.map((album) => album.mood),
    safeTracks.map((track) => track.mood),
  );

  return {
    album: primaryAlbum,
    albums,
    compilations,
    identity: cleanIdentity(config.identity, fallback.identity),
    platformLinks: normalizeArtistPlatformLinks(
      config.platformLinks,
      fallback.platformLinks,
    ),
    primaryPlayback: cleanPrimaryPlayback(
      config.primaryPlayback,
      fallback.primaryPlayback,
      albums,
      compilations,
      safeTracks,
    ),
    rhythms,
    seasonalAppearance: normalizeDjCarlosSeasonAppearance(
      config.seasonalAppearance,
      fallback.seasonalAppearance,
    ),
    tracks: safeTracks,
    upcomingRelease: cleanUpcomingRelease(
      config.upcomingRelease,
      fallback.upcomingRelease,
    ),
    updatedAt:
      typeof config.updatedAt === "string" && config.updatedAt.trim()
        ? config.updatedAt
        : fallback.updatedAt,
  };
}

export function tracksForDjCarlosAlbum(
  config: DjCarlosPageConfig,
  albumId: string,
) {
  return config.tracks.filter(
    (track) => track.section === "album" && track.albumId === albumId,
  );
}

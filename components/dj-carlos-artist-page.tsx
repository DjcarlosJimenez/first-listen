"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Disc3,
  ExternalLink,
  Heart,
  Headphones,
  Link2,
  ListMusic,
  MessageCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Share2,
  SkipBack,
  SkipForward,
  Smartphone,
  Sparkles,
  Settings,
  Video,
  X,
} from "lucide-react";
import { FaAmazon } from "react-icons/fa";
import { SiApplemusic, SiSpotify, SiYoutubemusic } from "react-icons/si";
import { ProviderPlayer, type ProviderTelemetrySnapshot } from "@/components/provider-player";
import { PwaInstallButton } from "@/components/pwa-install-prompt";
import { DjCarlosLogoTrademark, DjCarlosRightsNotice } from "@/components/dj-carlos-commercial-brand";
import { djCarlosCommercialIdentity } from "@/lib/dj-carlos-commercial-identity";
import { VERSE_WIDE_SOUND_ICON } from "@/lib/artist-link-hub";
import { djCarlosSeasonLogo } from "@/lib/dj-carlos-seasonal";
import { DjCarlosNewYearCountdown, DjCarlosNewYearFireworks, DjCarlosSeasonContext } from "./dj-carlos-new-year";
import { DjCarlosGreetingEnabled, useDjCarlosGreeting } from "./use-dj-carlos-greeting";
import { useDjCarlosVideoGreeting } from "./use-dj-carlos-video-greeting";
import { djCarlosVideoGreeting } from "@/lib/dj-carlos-video-greeting";
import seasonStyles from "./dj-carlos-season-preview.module.css";
import newYearStyles from "./dj-carlos-new-year.module.css";
import platformStyles from "./dj-carlos-platform-links.module.css";
import officialStyles from "./dj-carlos-official-ui.module.css";
import {
  DJ_CARLOS_PAGE_STORAGE_KEY,
  detectDjCarlosPlatform,
  isPlayableDjCarlosLink,
  labelForDjCarlosTrackSection,
  mergeDjCarlosRhythms,
  normalizeDjCarlosPageConfig,
  normalizeDjCarlosUpcomingSignals,
  normalizeDjCarlosVideoPlayCounts,
  sameDjCarlosRhythm,
  sortDjCarlosOfficialVideos,
  uniqueDjCarlosRhythms,
  type DjCarlosAlbum,
  type DjCarlosCompilation,
  type DjCarlosPageConfig,
  type DjCarlosTrack,
  type DjCarlosUpcomingReactionKey,
  type DjCarlosUpcomingPreviewClip,
  type DjCarlosUpcomingRelease,
  type DjCarlosUpcomingSignals,
  type DjCarlosVideoPlayCounts,
  type DjCarlosVideoSortMode,
} from "@/lib/dj-carlos-page";
import { nextDjCarlosQueueTrackId } from "@/lib/dj-carlos-playback";
import {
  ACTIVE_PLAYBACK_EVENT,
  dispatchWorkspaceV2PlaybackCommand,
} from "@/lib/workspace-v2";

type WebkitFullscreenDocument = Document & {
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenElement?: Element | null;
};

type WebkitFullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

const PLAYER_CHANNEL = "dj-carlos-jimenez";
const UPCOMING_FOLLOW_KEY = `${DJ_CARLOS_PAGE_STORAGE_KEY}:upcoming-follow`;
const UPCOMING_REACTION_KEY = `${DJ_CARLOS_PAGE_STORAGE_KEY}:upcoming-reaction`;
const VIDEO_VISITOR_KEY = `${DJ_CARLOS_PAGE_STORAGE_KEY}:video-visitor`;
const VIDEO_PLAY_DAY_KEY = `${DJ_CARLOS_PAGE_STORAGE_KEY}:video-play-day`;
const ALBUM_PLAYER_TRACK_ID = "dj-carlos-album-main-link";
const PREVIEW_PLAYER_ID = "dj-carlos-upcoming-preview-player";
const UPCOMING_REACTIONS: {
  key: DjCarlosUpcomingReactionKey;
  label: string;
}[] = [
  { key: "waiting", label: "La espero" },
  { key: "video", label: "Quiero video" },
  { key: "favorite", label: "Mi favorita" },
];
const AUTO_ADVANCE_COMPLETION_MARGIN_SECONDS = 1.5;
const COMPILATION_AUTO_ADVANCE_MARGIN_SECONDS = 5;

type DjCarlosShareTarget = {
  notice: string;
  text: string;
  title: string;
  url: string;
};

function playbackLabel(snapshot: ProviderTelemetrySnapshot | null) {
  if (!snapshot) return "LISTO";
  if (snapshot.playbackState === "playing") return "REPRODUCIENDO";
  if (snapshot.playbackState === "paused") return "PAUSADO";
  if (snapshot.playbackState === "completed") return "TERMINADO";
  if (snapshot.playbackState === "error") return "REVISAR LINK";
  return "CARGANDO";
}

function getVideoVisitorId() {
  const existing = window.localStorage.getItem(VIDEO_VISITOR_KEY);
  if (existing && /^[a-zA-Z0-9_-]{16,80}$/.test(existing)) return existing;

  const visitorId = typeof crypto.randomUUID === "function"
    ? crypto.randomUUID().replace(/-/g, "")
    : `${Date.now()}${Math.random().toString(36).slice(2)}`;
  window.localStorage.setItem(VIDEO_VISITOR_KEY, visitorId);
  return visitorId;
}

function videoPlayThreshold(duration: number) {
  if (!Number.isFinite(duration) || duration <= 0) return Number.POSITIVE_INFINITY;
  return Math.min(30, Math.max(10, duration * 0.25));
}

function upcomingPreviewTitleKey(value: string) {
  return value.trim().toLocaleLowerCase("es");
}

function upcomingReleaseLooksAvailable(status: string) {
  const value = status.toLocaleLowerCase("es");
  return value.includes("disponible") || value.includes("publicado");
}

function previewClipUrl(clipId: string) {
  return `/DJCarlosJimenez/preview-clips/${encodeURIComponent(clipId)}`;
}

function formatPreviewTime(seconds: number) {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const wholeSeconds = Math.floor(safeSeconds);
  return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

function albumsForConfig(config: DjCarlosPageConfig) {
  return config.albums?.length ? config.albums : [config.album];
}

function findAlbumBySlug(config: DjCarlosPageConfig, albumSlug?: string) {
  const normalizedSlug = albumSlug?.trim().toLowerCase();
  if (!normalizedSlug) return undefined;
  return albumsForConfig(config).find(
    (album) => album.slug.toLowerCase() === normalizedSlug,
  );
}

function selectedAlbumForConfig(
  config: DjCarlosPageConfig,
  albumSlug?: string,
) {
  const albums = albumsForConfig(config);
  return (
    findAlbumBySlug(config, albumSlug) ??
    albums[0] ??
    config.album
  );
}

function albumPlayerTrackId(albumId: string) {
  return `${ALBUM_PLAYER_TRACK_ID}-${albumId}`;
}

function compilationPlayerTrackId(compilationId: string, trackId?: string) {
  return trackId
    ? `dj-carlos-compilation-${compilationId}-${trackId}`
    : `dj-carlos-compilation-${compilationId}`;
}

function firstTrackIdForPlayback(
  config: DjCarlosPageConfig,
  albumSlug?: string,
) {
  if (albumSlug) {
    const album = selectedAlbumForConfig(config, albumSlug);
    if (isPlayableDjCarlosLink(album.link)) return albumPlayerTrackId(album.id);
    return (
      config.tracks.find(
        (track) => track.section === "album" && track.albumId === album.id,
      )?.id ??
      config.tracks[0]?.id ??
      ""
    );
  }

  const playback = config.primaryPlayback;
  if (playback.mode === "compilation") {
    const compilation = config.compilations.find(
      (item) => item.id === playback.sourceId,
    );
    if (compilation) {
      const requestedTrack = compilation.tracks.find(
        (track) =>
          track.id === playback.startTrackId &&
          isPlayableDjCarlosLink(track.link),
      );
      if (requestedTrack) {
        return compilationPlayerTrackId(compilation.id, requestedTrack.id);
      }
      const firstTrack = compilation.tracks.find((track) =>
        isPlayableDjCarlosLink(track.link),
      );
      if (firstTrack) {
        return compilationPlayerTrackId(compilation.id, firstTrack.id);
      }
      if (isPlayableDjCarlosLink(compilation.link)) {
        return compilationPlayerTrackId(compilation.id);
      }
    }
  }

  if (playback.mode === "top-ten") {
    const queue = config.tracks.filter((track) => track.section === "top-ten");
    return (
      queue.find((track) => track.id === playback.startTrackId)?.id ??
      queue[0]?.id ??
      config.tracks[0]?.id ??
      ""
    );
  }

  if (playback.mode === "custom") {
    return (
      playback.trackIds.find((trackId) =>
        config.tracks.some((track) => track.id === trackId),
      ) ??
      config.tracks[0]?.id ??
      ""
    );
  }

  const sourceAlbum =
    albumsForConfig(config).find((item) => item.id === playback.sourceId) ??
    selectedAlbumForConfig(config);
  const sourceTracks = config.tracks.filter(
    (track) => track.section === "album" && track.albumId === sourceAlbum.id,
  );
  if (playback.mode === "album-selection") {
    return (
      playback.trackIds.find((trackId) =>
        sourceTracks.some((track) => track.id === trackId),
      ) ??
      sourceTracks[0]?.id ??
      config.tracks[0]?.id ??
      ""
    );
  }
  const requestedTrack = sourceTracks.find(
    (track) => track.id === playback.startTrackId,
  );
  if (requestedTrack) return requestedTrack.id;
  if (isPlayableDjCarlosLink(sourceAlbum.link)) {
    return albumPlayerTrackId(sourceAlbum.id);
  }
  return sourceTracks[0]?.id ?? config.tracks[0]?.id ?? "";
}

function rotatePlaybackQueue(queue: DjCarlosTrack[], startTrackId: string) {
  if (!startTrackId || queue.length < 2) return queue;
  const index = queue.findIndex((track) => track.id === startTrackId);
  if (index <= 0) return queue;
  return [...queue.slice(index), ...queue.slice(0, index)];
}

function absoluteShareUrl(url: string) {
  if (/^https?:\/\//i.test(url)) return url;
  if (typeof window === "undefined") return url;
  return new URL(url, window.location.origin).toString();
}

function albumSharePath(album: DjCarlosAlbum) {
  return `/DJCarlosJimenez/album/${album.slug}`;
}

function withTrackShareParam(path: string, trackId: string) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}track=${encodeURIComponent(trackId)}`;
}

function trackMatchesRhythm(
  track: DjCarlosTrack,
  rhythm: string,
  albums: DjCarlosAlbum[],
) {
  if (sameDjCarlosRhythm(track.mood, rhythm)) return true;
  if (track.section !== "album" || !track.albumId) return false;
  const album = albums.find((item) => item.id === track.albumId);
  return album ? sameDjCarlosRhythm(album.mood, rhythm) : false;
}

async function copyShareText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return true;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "true");
  textarea.style.left = "-9999px";
  textarea.style.position = "fixed";
  textarea.style.top = "0";
  document.body.append(textarea);
  textarea.focus();
  textarea.select();

  try {
    return document.execCommand("copy");
  } finally {
    textarea.remove();
  }
}

function updateUpcomingSignals(
  config: DjCarlosPageConfig,
  signals: DjCarlosUpcomingSignals,
) {
  const safeSignals = normalizeDjCarlosUpcomingSignals(
    signals,
    config.upcomingRelease.signals,
  );

  return {
    ...config,
    upcomingRelease: {
      ...config.upcomingRelease,
      signals: safeSignals,
    },
  };
}

function mergeUpcomingSignals(
  current: DjCarlosUpcomingSignals,
  incoming: unknown,
): DjCarlosUpcomingSignals {
  const cleanIncoming = normalizeDjCarlosUpcomingSignals(incoming, current);
  return {
    followers: Math.max(current.followers, cleanIncoming.followers),
    reactions: {
      favorite: Math.max(
        current.reactions.favorite,
        cleanIncoming.reactions.favorite,
      ),
      video: Math.max(current.reactions.video, cleanIncoming.reactions.video),
      waiting: Math.max(
        current.reactions.waiting,
        cleanIncoming.reactions.waiting,
      ),
    },
  };
}

function bumpUpcomingSignal(
  signals: DjCarlosUpcomingSignals,
  action:
    | { type: "follow" }
    | { type: "reaction"; reaction: DjCarlosUpcomingReactionKey },
): DjCarlosUpcomingSignals {
  if (action.type === "follow") {
    return {
      ...signals,
      followers: signals.followers + 1,
    };
  }

  return {
    ...signals,
    reactions: {
      ...signals.reactions,
      [action.reaction]: signals.reactions[action.reaction] + 1,
    },
  };
}

export function DjCarlosArtistPage({
  initialConfig,
  initialAlbumSlug,
  initialVideoPlayCounts = {},
  heroDecoration,
  logoUrl: fallbackLogoUrl,
  officialSite = false,
}: {
  initialConfig: DjCarlosPageConfig;
  initialAlbumSlug?: string;
  initialVideoPlayCounts?: DjCarlosVideoPlayCounts;
  heroDecoration?: ReactNode;
  logoUrl: string;
  officialSite?: boolean;
}) {
  const { theme, now, appearance } = useContext(DjCarlosSeasonContext);
  const isNewYear = theme === "ano-nuevo";
  const fireworksActive = isNewYear && appearance.fireworks;
  const {
    cancelGreeting,
    greetingPlaying,
    markMusicRequested,
    playAfterGreeting,
    skipGreeting,
    tryAutomaticGreeting,
    waitingForFirstMusic,
  } = useDjCarlosGreeting(!officialSite && !isNewYear);
  const seasonGreetingEnabled = useContext(DjCarlosGreetingEnabled);
  const videoGreeting = djCarlosVideoGreeting(theme, officialSite && seasonGreetingEnabled, appearance.newYear);
  const {
    awaitingVideoGreeting,
    cancelVideoGreeting,
    onVideoGreetingTelemetry,
    pauseVideoGreeting,
    playAfterVideoGreeting,
    resumeVideoGreeting,
    skipVideoGreeting,
    tryAutomaticVideoGreeting,
    videoGreetingNeedsPlay,
    waitForVideoGreetingPlay,
    videoGreetingPaused,
    videoGreetingPlaying,
  } = useDjCarlosVideoGreeting(videoGreeting?.id);
  const requestPlaybackRef = useRef<(() => void) | null>(null);
  const pendingCompilationPlaybackRef = useRef<string | null>(null);
  const lastAutoAdvanceKeyRef = useRef<string | null>(null);
  const lastTelemetryStateRef =
    useRef<ProviderTelemetrySnapshot["playbackState"]>("loading");
  const autoPlayEnabledRef = useRef(true);
  const playerPausedByUserRef = useRef(false);
  const deepLinkTrackAppliedRef = useRef<string | null>(null);
  const loadedLocalConfigUpdatedAtRef = useRef("");
  const countedVideoPlayRef = useRef(new Set<string>());
  const pendingVideoPlayRef = useRef(new Set<string>());
  const shareNoticeTimerRef = useRef<number | null>(null);
  const playerStripRef = useRef<HTMLElement | null>(null);
  const albumPlayerEndRef = useRef<HTMLDivElement | null>(null);
  const [config, setConfig] = useState(() =>
    normalizeDjCarlosPageConfig(initialConfig),
  );
  const [activeId, setActiveId] = useState(() =>
    firstTrackIdForPlayback(
      normalizeDjCarlosPageConfig(initialConfig),
      initialAlbumSlug,
    ),
  );
  const [autoPlayEnabled, setAutoPlayEnabled] = useState(true);
  const [playerPausedByUser, setPlayerPausedByUser] = useState(false);
  const [playerVersion, setPlayerVersion] = useState(0);
  const [snapshot, setSnapshot] = useState<ProviderTelemetrySnapshot | null>(null);
  const [usingLocalDraft, setUsingLocalDraft] = useState(false);
  const [showTopTenList, setShowTopTenList] = useState(false);
  const [selectedRhythm, setSelectedRhythm] = useState("");
  const [selectedVideoRhythm, setSelectedVideoRhythm] = useState("");
  const [videoQueueActive, setVideoQueueActive] = useState(false);
  const [playerDocked, setPlayerDocked] = useState(false);
  const [albumPlayerHeight, setAlbumPlayerHeight] = useState(0);
  const [albumDockHeight, setAlbumDockHeight] = useState(0);
  const [albumPlayerOutOfView, setAlbumPlayerOutOfView] = useState(false);
  const [albumPlayerClosed, setAlbumPlayerClosed] = useState(false);
  const [videoViewerOpen, setVideoViewerOpen] = useState(false);
  const [activeCompilationId, setActiveCompilationId] = useState(() => {
    const normalized = normalizeDjCarlosPageConfig(initialConfig);
    return !initialAlbumSlug && normalized.primaryPlayback.mode === "compilation"
      ? normalized.primaryPlayback.sourceId
      : "";
  });
  const [videoSortMode, setVideoSortMode] =
    useState<DjCarlosVideoSortMode>("official");
  const [videoPlayCounts, setVideoPlayCounts] = useState(() =>
    normalizeDjCarlosVideoPlayCounts(initialVideoPlayCounts),
  );
  const [followingUpcoming, setFollowingUpcoming] = useState(false);
  const [selectedUpcomingReactions, setSelectedUpcomingReactions] = useState<
    DjCarlosUpcomingReactionKey[]
  >([]);
  const [shareNotice, setShareNotice] = useState("");

  useEffect(() => {
    const handleFullscreenChange = () => {
      const fullscreenDocument = document as WebkitFullscreenDocument;
      const fullscreenElement =
        document.fullscreenElement ?? fullscreenDocument.webkitFullscreenElement;
      if (!fullscreenElement) setVideoViewerOpen(false);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener(
      "webkitfullscreenchange",
      handleFullscreenChange as EventListener,
    );
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener(
        "webkitfullscreenchange",
        handleFullscreenChange as EventListener,
      );
    };
  }, []);

  useEffect(() => {
    const loadLocalConfig = () => {
      try {
        const saved = window.localStorage.getItem(DJ_CARLOS_PAGE_STORAGE_KEY);
        if (!saved) {
          setUsingLocalDraft(false);
          return;
        }
        const nextConfig = normalizeDjCarlosPageConfig(
          JSON.parse(saved),
          initialConfig,
        );
        const savedAt = Date.parse(nextConfig.updatedAt);
        const serverAt = Date.parse(initialConfig.updatedAt);
        if (
          Number.isFinite(serverAt) &&
          (!Number.isFinite(savedAt) || savedAt <= serverAt)
        ) {
          setUsingLocalDraft(false);
          return;
        }
        const routeNeedsLocalAlbum = Boolean(
          initialAlbumSlug &&
            !findAlbumBySlug(initialConfig, initialAlbumSlug) &&
            findAlbumBySlug(nextConfig, initialAlbumSlug),
        );
        const localConfigChanged =
          loadedLocalConfigUpdatedAtRef.current !== nextConfig.updatedAt;
        loadedLocalConfigUpdatedAtRef.current = nextConfig.updatedAt;
        setUsingLocalDraft(true);
        setConfig(nextConfig);
        setActiveId(
          (current) =>
            routeNeedsLocalAlbum || localConfigChanged
              ? firstTrackIdForPlayback(nextConfig, initialAlbumSlug)
              : current || firstTrackIdForPlayback(nextConfig, initialAlbumSlug),
        );
        if (!initialAlbumSlug && localConfigChanged) {
          setActiveCompilationId(
            nextConfig.primaryPlayback.mode === "compilation"
              ? nextConfig.primaryPlayback.sourceId
              : "",
          );
          setVideoQueueActive(false);
          setSelectedRhythm("");
        }
      } catch {
        window.localStorage.removeItem(DJ_CARLOS_PAGE_STORAGE_KEY);
        setUsingLocalDraft(false);
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === DJ_CARLOS_PAGE_STORAGE_KEY) loadLocalConfig();
    };

    loadLocalConfig();
    window.addEventListener("focus", loadLocalConfig);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("focus", loadLocalConfig);
      window.removeEventListener("storage", handleStorage);
    };
  }, [initialAlbumSlug, initialConfig]);

  useEffect(() => {
    try {
      setFollowingUpcoming(
        window.localStorage.getItem(UPCOMING_FOLLOW_KEY) === "true",
      );
      const storedReaction = window.localStorage.getItem(UPCOMING_REACTION_KEY);
      let storedReactions: unknown = [];
      try {
        storedReactions = JSON.parse(storedReaction || "[]");
      } catch {
        storedReactions = storedReaction;
      }
      if (Array.isArray(storedReactions)) {
        setSelectedUpcomingReactions(
          storedReactions.filter((value): value is DjCarlosUpcomingReactionKey =>
            UPCOMING_REACTIONS.some((reaction) => reaction.key === value),
          ),
        );
      } else if (
        UPCOMING_REACTIONS.some((reaction) => reaction.key === storedReactions)
      ) {
        setSelectedUpcomingReactions([
          storedReactions as DjCarlosUpcomingReactionKey,
        ]);
      }
    } catch {
      setFollowingUpcoming(false);
      setSelectedUpcomingReactions([]);
    }
  }, []);

  const { tracks } = config;
  const artistLogoUrl = config.identity.logoUrl || fallbackLogoUrl;
  const artistPortraitUrl = config.identity.portraitUrl;
  const showArtistPortrait =
    config.identity.showPortrait && Boolean(artistPortraitUrl);
  const albums = useMemo(() => albumsForConfig(config), [config]);
  const album = useMemo(
    () => selectedAlbumForConfig(config, initialAlbumSlug),
    [config, initialAlbumSlug],
  );
  const isAlbumDetail = Boolean(initialAlbumSlug);
  const followAlbumPlayer = officialSite && isAlbumDetail;
  const showDockedPlayer = playerDocked || (followAlbumPlayer && albumPlayerOutOfView && !albumPlayerClosed);

  useEffect(() => {
    if (!followAlbumPlayer) return;
    const strip = playerStripRef.current;
    const marker = albumPlayerEndRef.current;
    if (!strip || !marker) return;

    const recordPlayerSize = () => {
      if (strip.classList.contains("is-video-viewer")) return;
      if (strip.classList.contains("is-player-docked")) {
        setAlbumDockHeight(strip.offsetHeight);
      } else {
        setAlbumPlayerHeight(strip.offsetHeight);
      }
    };
    recordPlayerSize();
    const size = new ResizeObserver(recordPlayerSize);
    size.observe(strip);

    const visibility = new IntersectionObserver(([entry]) => {
      const outOfView = entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0);
      setAlbumPlayerOutOfView(outOfView);
      if (!outOfView && entry.isIntersecting) setAlbumPlayerClosed(false);
    });
    visibility.observe(marker);
    return () => {
      size.disconnect();
      visibility.disconnect();
    };
  }, [followAlbumPlayer, initialAlbumSlug]);
  const albumTracks = useMemo(
    () =>
      tracks.filter(
        (track) => track.section === "album" && track.albumId === album.id,
      ),
    [album.id, tracks],
  );
  const topTenTracks = useMemo(
    () => tracks.filter((track) => track.section === "top-ten").slice(0, 10),
    [tracks],
  );
  const officialVideos = useMemo(
    () => tracks.filter((track) => track.section === "official-video"),
    [tracks],
  );
  const compilations = useMemo(
    () => config.compilations.filter(
      (compilation) =>
        compilation.enabled &&
        (
          isPlayableDjCarlosLink(compilation.link) ||
          compilation.tracks.some((track) => isPlayableDjCarlosLink(track.link))
        ),
    ),
    [config.compilations],
  );
  const compilationPlaybackTracks = useMemo(
    () => compilations.flatMap((compilation) => {
      const playableSingles = compilation.tracks.filter((track) =>
        isPlayableDjCarlosLink(track.link),
      );
      if (playableSingles.length) {
        return playableSingles.map((track) => ({
          compilationId: compilation.id,
          sourceTrackId: track.id,
          track: {
            artist: "DJ Carlos Jimenez Compositor",
            badge: "Compilacion",
            coverUrl: compilation.coverUrl || artistLogoUrl,
            id: compilationPlayerTrackId(compilation.id, track.id),
            link: track.link,
            mood: track.mood,
            platform: detectDjCarlosPlatform(track.link),
            release: compilation.title,
            section: "top-ten" as const,
            subtitle: `${compilation.title} · ${track.mood}`,
            title: track.title,
          },
        }));
      }
      if (!isPlayableDjCarlosLink(compilation.link)) return [];
      return [{
        compilationId: compilation.id,
        sourceTrackId: "",
        track: {
          artist: "DJ Carlos Jimenez Compositor",
          badge: "Compilacion",
          coverUrl: compilation.coverUrl || artistLogoUrl,
          id: compilationPlayerTrackId(compilation.id),
          link: compilation.link,
          mood: compilation.mood,
          platform: detectDjCarlosPlatform(compilation.link),
          release: compilation.title,
          section: "top-ten" as const,
          subtitle: compilation.description || "Lista especial",
          title: compilation.title,
        },
      }];
    }),
    [artistLogoUrl, compilations],
  );
  const compilationPlayerTracks = useMemo<DjCarlosTrack[]>(
    () => compilationPlaybackTracks.map((item) => item.track),
    [compilationPlaybackTracks],
  );
  const compilationIdByTrackId = useMemo(
    () => new Map(
      compilationPlaybackTracks.map((item) => [item.track.id, item.compilationId]),
    ),
    [compilationPlaybackTracks],
  );
  const activeCompilationQueue = useMemo(
    () => compilationPlaybackTracks
      .filter((item) => item.compilationId === activeCompilationId)
      .map((item) => item.track),
    [activeCompilationId, compilationPlaybackTracks],
  );
  const videoRhythms = useMemo(
    () => uniqueDjCarlosRhythms(officialVideos.map((track) => track.mood)),
    [officialVideos],
  );
  const filteredOfficialVideos = useMemo(
    () => selectedVideoRhythm
      ? officialVideos.filter((track) =>
          sameDjCarlosRhythm(track.mood, selectedVideoRhythm),
        )
      : officialVideos,
    [officialVideos, selectedVideoRhythm],
  );
  const orderedOfficialVideos = useMemo(
    () => sortDjCarlosOfficialVideos(
      filteredOfficialVideos,
      videoPlayCounts,
      videoSortMode,
    ),
    [filteredOfficialVideos, videoPlayCounts, videoSortMode],
  );
  const allAlbumTracks = useMemo(
    () => tracks.filter((track) => track.section === "album"),
    [tracks],
  );
  const upcomingRelease = config.upcomingRelease;
  const albumTrackCounts = useMemo(() => {
    const counts = new Map<string, number>();
    tracks.forEach((track) => {
      if (track.section !== "album" || !track.albumId) return;
      counts.set(track.albumId, (counts.get(track.albumId) ?? 0) + 1);
    });
    return counts;
  }, [tracks]);
  const serverAlbumSlugs = useMemo(
    () => new Set(albumsForConfig(initialConfig).map((item) => item.slug)),
    [initialConfig],
  );
  const albumPlayerTracks = useMemo<DjCarlosTrack[]>(
    () => albums
      .filter((item) => isPlayableDjCarlosLink(item.link))
      .map((item) => ({
        artist: "DJ Carlos Jimenez Compositor",
        badge: item.badge,
        coverUrl: item.coverUrl || artistLogoUrl,
        id: albumPlayerTrackId(item.id),
        link: item.link,
        mood: item.mood,
        platform: detectDjCarlosPlatform(item.link),
        release: item.title,
        section: "album" as const,
        subtitle: item.subtitle,
        title: item.title,
      })),
    [albums, artistLogoUrl],
  );
  const albumPlayerTrackByAlbumId = useMemo(
    () => new Map(
      albums.map((item) => [
        item.id,
        albumPlayerTracks.find(
          (track) => track.id === albumPlayerTrackId(item.id),
        ) ?? null,
      ]),
    ),
    [albumPlayerTracks, albums],
  );
  const albumIdByPlayerTrackId = useMemo(
    () => new Map(
      albums.map((item) => [albumPlayerTrackId(item.id), item.id]),
    ),
    [albums],
  );
  const albumPlayerTrack = albumPlayerTrackByAlbumId.get(album.id) ?? null;
  const basePlayQueue = useMemo(
    () => [...albumTracks, ...topTenTracks, ...officialVideos],
    [albumTracks, officialVideos, topTenTracks],
  );
  const libraryPlayQueue = useMemo(
    () => [...allAlbumTracks, ...topTenTracks, ...officialVideos],
    [allAlbumTracks, officialVideos, topTenTracks],
  );
  const primaryPlayQueue = useMemo(() => {
    const playback = config.primaryPlayback;
    if (playback.mode === "compilation") {
      const queue = compilationPlaybackTracks
        .filter((item) => item.compilationId === playback.sourceId)
        .map((item) => item.track);
      const startTrackId = compilationPlaybackTracks.find(
        (item) =>
          item.compilationId === playback.sourceId &&
          item.sourceTrackId === playback.startTrackId,
      )?.track.id ?? "";
      return rotatePlaybackQueue(queue, startTrackId);
    }

    if (playback.mode === "top-ten") {
      return rotatePlaybackQueue(topTenTracks, playback.startTrackId);
    }

    if (playback.mode === "custom") {
      const queue = playback.trackIds
        .map((trackId) => tracks.find((track) => track.id === trackId))
        .filter((track): track is DjCarlosTrack => Boolean(track));
      return rotatePlaybackQueue(queue, playback.startTrackId);
    }

    const sourceAlbum =
      albums.find((item) => item.id === playback.sourceId) ?? album;
    const sourceTracks = tracks.filter(
      (track) =>
        track.section === "album" && track.albumId === sourceAlbum.id,
    );
    if (playback.mode === "album-selection") {
      const queue = playback.trackIds
        .map((trackId) => sourceTracks.find((track) => track.id === trackId))
        .filter((track): track is DjCarlosTrack => Boolean(track));
      return rotatePlaybackQueue(queue, playback.startTrackId);
    }

    if (playback.startTrackId) {
      return rotatePlaybackQueue(sourceTracks, playback.startTrackId);
    }
    const providerAlbumTrack = albumPlayerTrackByAlbumId.get(sourceAlbum.id);
    return providerAlbumTrack ? [providerAlbumTrack] : sourceTracks;
  }, [
    album,
    albumPlayerTrackByAlbumId,
    albums,
    compilationPlaybackTracks,
    config.primaryPlayback,
    topTenTracks,
    tracks,
  ]);
  const defaultPlayQueue = isAlbumDetail
    ? basePlayQueue
    : primaryPlayQueue.length
      ? primaryPlayQueue
      : basePlayQueue;
  const playQueue = useMemo(
    () => activeCompilationId && activeCompilationQueue.length
      ? activeCompilationQueue
      : videoQueueActive
        ? orderedOfficialVideos
        : selectedRhythm
          ? [
              ...libraryPlayQueue.filter(
                (track) =>
                  track.section !== "official-video" &&
                  trackMatchesRhythm(track, selectedRhythm, albums),
              ),
              ...officialVideos,
            ]
          : defaultPlayQueue,
    [
      activeCompilationId,
      activeCompilationQueue,
      albums,
      defaultPlayQueue,
      libraryPlayQueue,
      officialVideos,
      orderedOfficialVideos,
      selectedRhythm,
      videoQueueActive,
    ],
  );
  const activeTrack = useMemo(() => {
    return (
      albumPlayerTracks.find((track) => track.id === activeId) ??
      compilationPlayerTracks.find((track) => track.id === activeId) ??
      tracks.find((track) => track.id === activeId) ??
      playQueue[0] ??
      tracks[0] ??
      null
    );
  }, [activeId, albumPlayerTracks, compilationPlayerTracks, playQueue, tracks]);
  const moodFilters = useMemo(() => {
    const usedRhythms = mergeDjCarlosRhythms(
      albums.map((item) => item.mood),
      tracks.map((track) => track.mood),
    );
    return mergeDjCarlosRhythms(
      config.rhythms.filter((rhythm) =>
        usedRhythms.some((used) => sameDjCarlosRhythm(used, rhythm)),
      ),
      usedRhythms,
    );
  }, [albums, config.rhythms, tracks]);
  const visibleAlbums = useMemo(
    () =>
      selectedRhythm
        ? albums.filter(
            (item) =>
              sameDjCarlosRhythm(item.mood, selectedRhythm) ||
              tracks.some(
                (track) =>
                  track.section === "album" &&
                  track.albumId === item.id &&
                  sameDjCarlosRhythm(track.mood, selectedRhythm),
              ),
          )
        : albums,
    [albums, selectedRhythm, tracks],
  );
  const visibleAlbumTracks = useMemo(
    () =>
      selectedRhythm
        ? albumTracks.filter((track) =>
            trackMatchesRhythm(track, selectedRhythm, albums),
          )
        : albumTracks,
    [albumTracks, albums, selectedRhythm],
  );
  const visibleTopTenTracks = useMemo(
    () =>
      selectedRhythm
        ? topTenTracks.filter((track) =>
            trackMatchesRhythm(track, selectedRhythm, albums),
          )
        : topTenTracks,
    [albums, selectedRhythm, topTenTracks],
  );
  const showShareNotice = useCallback((message: string) => {
    setShareNotice(message);
    if (shareNoticeTimerRef.current !== null) {
      window.clearTimeout(shareNoticeTimerRef.current);
    }
    shareNoticeTimerRef.current = window.setTimeout(() => {
      setShareNotice("");
      shareNoticeTimerRef.current = null;
    }, 2600);
  }, []);

  const shareTarget = useCallback(
    async ({ notice, text, title, url }: DjCarlosShareTarget) => {
      const finalUrl = absoluteShareUrl(url);

      try {
        if (navigator.share) {
          await navigator.share({ text, title, url: finalUrl });
        } else {
          const copied = await copyShareText(finalUrl);
          if (!copied) throw new Error("copy failed");
        }
        showShareNotice(notice);
      } catch (error) {
        const errorName =
          error && typeof error === "object" && "name" in error
            ? String(error.name)
            : "";
        if (errorName === "AbortError") {
          return;
        }
        showShareNotice("No se pudo compartir. Intenta otra vez.");
      }
    },
    [showShareNotice],
  );

  const pageSharePath = isAlbumDetail ? albumSharePath(album) : "/DJCarlosJimenez";

  const sharePage = () =>
    shareTarget({
      notice: isAlbumDetail ? "Link del album listo." : "Link de la pagina listo.",
      text: isAlbumDetail
        ? `Escucha ${album.title} de DJ Carlos Jimenez.`
        : "Escucha la pagina oficial de DJ Carlos Jimenez.",
      title: isAlbumDetail
        ? `${album.title} | DJ Carlos Jimenez`
        : "DJ Carlos Jimenez",
      url: pageSharePath,
    });

  const shareAlbum = (targetAlbum: DjCarlosAlbum) =>
    shareTarget({
      notice: "Link del album listo.",
      text: `Escucha ${targetAlbum.title} de DJ Carlos Jimenez.`,
      title: `${targetAlbum.title} | DJ Carlos Jimenez`,
      url: albumSharePath(targetAlbum),
    });

  const shareOriginalAlbum = (targetAlbum: DjCarlosAlbum) =>
    shareTarget({
      notice: "Link original del album listo.",
      text: `Escucha ${targetAlbum.title} en la plataforma original.`,
      title: targetAlbum.title,
      url: targetAlbum.link || albumSharePath(targetAlbum),
    });

  const shareCompilation = (compilation: DjCarlosCompilation) =>
    shareTarget({
      notice: "Link de la compilacion listo.",
      text: `Escucha ${compilation.title} de DJ Carlos Jimenez.`,
      title: `${compilation.title} | DJ Carlos Jimenez`,
      url: `/DJCarlosJimenez#compilacion-${compilation.id}`,
    });

  const trackSharePath = (track: DjCarlosTrack) => {
    const trackAlbum = track.albumId
      ? albums.find((item) => item.id === track.albumId)
      : null;
    const basePath =
      trackAlbum && track.section === "album"
        ? albumSharePath(trackAlbum)
        : "/DJCarlosJimenez";
    return withTrackShareParam(basePath, track.id);
  };

  const shareTrack = (track: DjCarlosTrack) =>
    shareTarget({
      notice: "Link de la cancion listo.",
      text: `Escucha ${track.title} de DJ Carlos Jimenez.`,
      title: `${track.title} | DJ Carlos Jimenez`,
      url: trackSharePath(track),
    });

  const shareOriginalTrack = (track: DjCarlosTrack) =>
    shareTarget({
      notice: "Link original listo.",
      text: `Escucha ${track.title} en ${track.platform}.`,
      title: track.title,
      url: track.link,
    });

  const shareActiveTrack = () => {
    if (!activeTrack) return Promise.resolve();
    const activeAlbumId = albumIdByPlayerTrackId.get(activeTrack.id);
    const activeAlbum = activeAlbumId
      ? albums.find((item) => item.id === activeAlbumId)
      : null;
    if (activeAlbum) return shareAlbum(activeAlbum);
    return shareTrack(activeTrack);
  };

  const handlePlayerTelemetry = useCallback((nextSnapshot: ProviderTelemetrySnapshot) => {
    const previousState = lastTelemetryStateRef.current;
    let normalizedSnapshot = nextSnapshot;

    if (
      nextSnapshot.playbackState === "paused" &&
      previousState === "playing"
    ) {
      const pausedAtEnd =
        nextSnapshot.duration > 0 &&
        nextSnapshot.currentTime >=
          Math.max(
            0,
            nextSnapshot.duration -
              (activeCompilationId
                ? COMPILATION_AUTO_ADVANCE_MARGIN_SECONDS
                : AUTO_ADVANCE_COMPLETION_MARGIN_SECONDS),
          );

      if (autoPlayEnabledRef.current && !playerPausedByUserRef.current && pausedAtEnd) {
        normalizedSnapshot = {
          ...nextSnapshot,
          currentTime: nextSnapshot.duration,
          playbackState: "completed",
        };
      } else {
        setAutoPlayEnabled(false);
        setPlayerPausedByUser(true);
      }
    }

    setSnapshot(normalizedSnapshot);

    if (normalizedSnapshot.playbackState === "playing") {
      setPlayerPausedByUser(false);
      if (activeTrack?.section !== "official-video") markMusicRequested();
    }

    lastTelemetryStateRef.current = normalizedSnapshot.playbackState;
  }, [activeCompilationId, activeTrack?.section, markMusicRequested]);

  useEffect(() => {
    autoPlayEnabledRef.current = autoPlayEnabled;
  }, [autoPlayEnabled]);

  useEffect(() => {
    playerPausedByUserRef.current = playerPausedByUser;
  }, [playerPausedByUser]);

  useEffect(() => {
    if (activeTrack || !playQueue[0]) return;
    setActiveId(playQueue[0].id);
  }, [activeTrack, playQueue]);

  useEffect(() => {
    if (
      selectedVideoRhythm &&
      !videoRhythms.some((rhythm) =>
        sameDjCarlosRhythm(rhythm, selectedVideoRhythm),
      )
    ) {
      setSelectedVideoRhythm("");
    }
  }, [selectedVideoRhythm, videoRhythms]);

  useEffect(() => {
    if (
      activeTrack?.section !== "official-video" ||
      snapshot?.playbackState !== "playing" ||
      !snapshot.pageVisible ||
      !snapshot.pageFocused ||
      snapshot.currentTime < videoPlayThreshold(snapshot.duration)
    ) {
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const dailyKey = `${VIDEO_PLAY_DAY_KEY}:${today}:${activeTrack.id}`;
    if (countedVideoPlayRef.current.has(dailyKey)) return;
    try {
      if (window.localStorage.getItem(dailyKey) === "counted") {
        countedVideoPlayRef.current.add(dailyKey);
        return;
      }
    } catch {
      // El servidor tambien evita conteos repetidos durante la misma sesion.
    }
    if (pendingVideoPlayRef.current.has(dailyKey)) return;

    pendingVideoPlayRef.current.add(dailyKey);
    let visitorId = "";
    try {
      visitorId = getVideoVisitorId();
    } catch {
      visitorId = `${Date.now()}${Math.random().toString(36).slice(2)}`;
    }

    void fetch("/DJCarlosJimenez/video-plays", {
      body: JSON.stringify({ trackId: activeTrack.id, visitorId }),
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      method: "POST",
    })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json().catch(() => null);
        if (data?.counts) {
          setVideoPlayCounts(normalizeDjCarlosVideoPlayCounts(data.counts));
        }
        countedVideoPlayRef.current.add(dailyKey);
        try {
          window.localStorage.setItem(dailyKey, "counted");
        } catch {
          // El conteo ya quedo guardado en el servidor.
        }
      })
      .finally(() => {
        pendingVideoPlayRef.current.delete(dailyKey);
      });
  }, [
    activeTrack?.id,
    activeTrack?.section,
    snapshot?.currentTime,
    snapshot?.duration,
    snapshot?.pageFocused,
    snapshot?.pageVisible,
    snapshot?.playbackState,
  ]);

  useEffect(() => {
    return () => {
      if (shareNoticeTimerRef.current !== null) {
        window.clearTimeout(shareNoticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      const requestedTrackId = new URLSearchParams(window.location.search).get(
        "track",
      );
      if (
        !requestedTrackId ||
        deepLinkTrackAppliedRef.current === requestedTrackId
      ) {
        return;
      }
      const hasTrack =
        tracks.some((track) => track.id === requestedTrackId) ||
        albumPlayerTracks.some((track) => track.id === requestedTrackId);
      if (!hasTrack) return;

      deepLinkTrackAppliedRef.current = requestedTrackId;
      lastTelemetryStateRef.current = "loading";
      setSnapshot(null);
      setAutoPlayEnabled(true);
      setPlayerPausedByUser(false);
      const requestedTrackIsVideo = tracks.some(
        (track) =>
          track.id === requestedTrackId && track.section === "official-video",
      );
      setVideoQueueActive(requestedTrackIsVideo);
      setPlayerDocked(true);
      setVideoViewerOpen(false);
      setActiveId(requestedTrackId);
      setPlayerVersion((version) => version + 1);
    } catch {
      // Deep links are optional; the page still plays the normal queue.
    }
  }, [albumPlayerTracks, tracks]);

  const firstTrackId = activeTrack?.id;
  const firstTrackSection = activeTrack?.section;
  useEffect(() => {
    if (!waitingForFirstMusic || !firstTrackId || firstTrackSection === "official-video" ||
        playerPausedByUser || (deepLinkTrackAppliedRef.current &&
          deepLinkTrackAppliedRef.current !== firstTrackId)) return;

    const timer = window.setTimeout(() => {
      tryAutomaticGreeting(() => {
        setSnapshot(null);
        setAutoPlayEnabled(true);
        setPlayerPausedByUser(false);
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [firstTrackId, firstTrackSection, playerPausedByUser, tryAutomaticGreeting, waitingForFirstMusic]);

  useEffect(() => {
    if (!officialSite || !firstTrackId || playerPausedByUser) return;

    if (tryAutomaticVideoGreeting(() => {
      setSnapshot(null);
      setAutoPlayEnabled(true);
      setPlayerPausedByUser(false);
    })) setPlayerDocked(true);
  }, [firstTrackId, officialSite, playerPausedByUser, tryAutomaticVideoGreeting]);

  useEffect(() => {
    const compilationQueueActive = Boolean(
      activeCompilationId && activeCompilationQueue.length,
    );
    if (
      snapshot?.playbackState !== "completed" ||
      (
        (!compilationQueueActive || officialSite) &&
        (playerPausedByUser || !autoPlayEnabled)
      )
    ) {
      return;
    }
    const activeTrackId = activeTrack?.id ?? null;
    if (activeTrackId && albumIdByPlayerTrackId.has(activeTrackId)) return;

    const nextTrackId = nextDjCarlosQueueTrackId(activeTrackId, playQueue);
    if (!nextTrackId) return;

    const completionKey = `${activeTrackId ?? "none"}:${playerVersion}`;
    if (lastAutoAdvanceKeyRef.current === completionKey) return;

    const advanceTimer = window.setTimeout(() => {
      lastAutoAdvanceKeyRef.current = completionKey;
      if (compilationQueueActive && !officialSite) {
        pendingCompilationPlaybackRef.current = nextTrackId;
      }
      lastTelemetryStateRef.current = "loading";
      setSnapshot(null);
      setAutoPlayEnabled(true);
      setPlayerPausedByUser(false);
      setActiveId(nextTrackId);
      setPlayerVersion((version) => version + 1);
    }, officialSite ? 0 : 700);

    return () => window.clearTimeout(advanceTimer);
  }, [
    activeCompilationId,
    activeCompilationQueue.length,
    activeTrack?.id,
    albumIdByPlayerTrackId,
    autoPlayEnabled,
    officialSite,
    playQueue,
    playerPausedByUser,
    playerVersion,
    snapshot?.playbackState,
  ]);

  useEffect(() => {
    const pendingTrackId = pendingCompilationPlaybackRef.current;
    if (!pendingTrackId || activeTrack?.id !== pendingTrackId) return;
    const timer = window.setTimeout(() => {
      if (pendingCompilationPlaybackRef.current !== pendingTrackId) return;
      requestPlaybackRef.current?.();
      pendingCompilationPlaybackRef.current = null;
    }, 180);
    return () => window.clearTimeout(timer);
  }, [activeTrack?.id, playerVersion]);

  const exitVideoFullscreen = () => {
    const fullscreenDocument = document as WebkitFullscreenDocument;
    const fullscreenElement =
      document.fullscreenElement ?? fullscreenDocument.webkitFullscreenElement;
    if (!fullscreenElement) return;

    try {
      const exitResult = document.exitFullscreen
        ? document.exitFullscreen()
        : fullscreenDocument.webkitExitFullscreen?.();
      if (exitResult instanceof Promise) void exitResult.catch(() => undefined);
    } catch {
      // The CSS viewer still closes if the browser refuses the fullscreen request.
    }
  };

  const openPlayerFullscreen = () => {
    setPlayerDocked(true);
    setVideoViewerOpen(true);
    const playerStrip = playerStripRef.current as WebkitFullscreenElement | null;
    if (!playerStrip) return;

    try {
      const fullscreenResult = playerStrip.requestFullscreen
        ? playerStrip.requestFullscreen()
        : playerStrip.webkitRequestFullscreen?.();
      if (fullscreenResult instanceof Promise) {
        void fullscreenResult.catch(() => undefined);
      }
    } catch {
      // Mobile browsers without the Fullscreen API use the full-viewport CSS fallback.
    }
  };

  const playTrack = (
    trackId: string,
    forceOfficialVideo = false,
    preparePlayback?: () => void,
  ) => {
    const compilationId = compilationIdByTrackId.get(trackId) ?? "";
    const trackIsOfficialVideo =
      forceOfficialVideo ||
      (!compilationId &&
        tracks.some(
          (track) => track.id === trackId && track.section === "official-video",
        ));
    const begin = () => {
      preparePlayback?.();
      setActiveCompilationId(compilationId);
      setVideoQueueActive(trackIsOfficialVideo);
      setPlayerDocked(true);
      setVideoViewerOpen(false);
      exitVideoFullscreen();
      lastAutoAdvanceKeyRef.current = null;
      lastTelemetryStateRef.current = "loading";
      setSnapshot(null);
      setAutoPlayEnabled(true);
      setPlayerPausedByUser(false);
      setActiveId(trackId);
      setPlayerVersion((version) => version + 1);
    };
    if (officialSite) {
      setPlayerDocked(true);
      playAfterVideoGreeting(begin);
      if (videoGreetingPlaying) {
        resumeVideoGreeting();
        requestPlaybackRef.current?.();
      }
    } else if (trackIsOfficialVideo) {
      cancelGreeting();
      begin();
    } else {
      setPlayerDocked(true);
      playAfterGreeting(begin);
    }
  };

  const playCompilation = (
    compilation: DjCarlosCompilation,
    compilationTrackId?: string,
  ) => {
    const requestedPlayerId = compilationTrackId
      ? compilationPlayerTrackId(compilation.id, compilationTrackId)
      : "";
    const match = compilationPlaybackTracks.find(
      (item) =>
        item.compilationId === compilation.id &&
        (!requestedPlayerId || item.track.id === requestedPlayerId),
    );
    if (match) {
      playTrack(match.track.id, false, officialSite ? undefined : () => {
        pendingCompilationPlaybackRef.current = match.track.id;
        requestPlaybackRef.current?.();
      });
    }
  };

  const playAlbum = () => {
    if (albumPlayerTrack) {
      playTrack(albumPlayerTrack.id);
      return;
    }
    if (albumTracks[0]) {
      playTrack(albumTracks[0].id);
      return;
    }
  };

  const playCurrent = () => {
    if (videoGreetingPlaying) {
      resumeVideoGreeting();
      requestPlaybackRef.current?.();
      return;
    }
    if (greetingPlaying) {
      skipGreeting();
      return;
    }
    setPlayerDocked(true);
    const begin = () => {
      setSnapshot(null);
      setAutoPlayEnabled(true);
      setPlayerPausedByUser(false);
    };
    if (officialSite && activeTrack) {
      if (!playAfterVideoGreeting(begin)) requestPlaybackRef.current?.();
    } else if (activeTrack?.section === "official-video") {
      begin();
      requestPlaybackRef.current?.();
    } else if (activeTrack) {
      playAfterGreeting(() => {
        begin();
        requestPlaybackRef.current?.();
      });
    }
  };

  const pauseCurrent = () => {
    cancelGreeting();
    pauseVideoGreeting();
    setAutoPlayEnabled(false);
    setPlayerPausedByUser(true);
    setSnapshot((current) =>
      current
        ? { ...current, playbackState: "paused" }
        : current,
    );
    dispatchWorkspaceV2PlaybackCommand("pause", {
      channel: PLAYER_CHANNEL,
      source: "user-click",
    });
  };

  const minimizePlayerViewer = () => {
    setPlayerDocked(true);
    setVideoViewerOpen(false);
    exitVideoFullscreen();
  };

  const closePlayerViewer = () => {
    if (followAlbumPlayer) setAlbumPlayerClosed(true);
    cancelVideoGreeting();
    pauseCurrent();
    setPlayerDocked(false);
    setVideoViewerOpen(false);
    exitVideoFullscreen();
  };

  const jumpTrack = (direction: 1 | -1) => {
    if (videoGreetingPlaying) {
      skipVideoGreeting();
      return;
    }
    if (!activeTrack || playQueue.length < 2) return;
    const index = playQueue.findIndex((track) => track.id === activeTrack.id);
    const nextIndex =
      index === -1 ? 0 : (index + direction + playQueue.length) % playQueue.length;
    playTrack(playQueue[nextIndex].id, videoQueueActive);
  };

  const playFirstTopTen = () => {
    if (visibleTopTenTracks[0]) {
      playTrack(visibleTopTenTracks[0].id);
      return;
    }
    playAlbum();
  };

  const playFirstVideo = () => {
    if (orderedOfficialVideos[0]) playTrack(orderedOfficialVideos[0].id, true);
  };

  const playOfficialVideoTrack = (trackId: string) => {
    playTrack(trackId, true);
  };

  const selectVideoRhythm = (rhythm: string) => {
    setSelectedVideoRhythm(rhythm);
  };

  const clearRhythmFilter = () => {
    setSelectedRhythm("");
  };

  const selectRhythm = (rhythm: string) => {
    if (selectedRhythm && sameDjCarlosRhythm(selectedRhythm, rhythm)) {
      setSelectedRhythm("");
      return;
    }

    setSelectedRhythm(rhythm);

    const match =
      libraryPlayQueue.find((track) =>
        trackMatchesRhythm(track, rhythm, albums),
      ) ??
      (sameDjCarlosRhythm(album.mood, rhythm) ? albumPlayerTrack : null);
    if (match) playTrack(match.id);
  };

  const recordUpcomingFollow = async () => {
    if (followingUpcoming || !upcomingRelease.enabled) return;
    setFollowingUpcoming(true);
    try {
      window.localStorage.setItem(UPCOMING_FOLLOW_KEY, "true");
    } catch {
      // Local storage is only used to avoid repeated clicks on this device.
    }
    setConfig((current) =>
      updateUpcomingSignals(
        current,
        bumpUpcomingSignal(current.upcomingRelease.signals, { type: "follow" }),
      ),
    );

    const response = await fetch("/DJCarlosJimenez/signals", {
      body: JSON.stringify({ action: "follow" }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (data?.signals) {
      setConfig((current) =>
        updateUpcomingSignals(
          current,
          mergeUpcomingSignals(current.upcomingRelease.signals, data.signals),
        ),
      );
    }
  };

  const recordUpcomingReaction = async (
    reaction: DjCarlosUpcomingReactionKey,
  ) => {
    if (
      selectedUpcomingReactions.includes(reaction) ||
      !upcomingRelease.enabled
    ) {
      return;
    }
    const nextSelectedReactions = [...selectedUpcomingReactions, reaction];
    setSelectedUpcomingReactions(nextSelectedReactions);
    try {
      window.localStorage.setItem(
        UPCOMING_REACTION_KEY,
        JSON.stringify(nextSelectedReactions),
      );
    } catch {
      // Local storage is only used to avoid repeated clicks on this device.
    }
    setConfig((current) =>
      updateUpcomingSignals(
        current,
        bumpUpcomingSignal(current.upcomingRelease.signals, {
          reaction,
          type: "reaction",
        }),
      ),
    );

    const response = await fetch("/DJCarlosJimenez/signals", {
      body: JSON.stringify({ action: "reaction", reaction }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
    }).catch(() => null);
    const data = await response?.json().catch(() => null);
    if (data?.signals) {
      setConfig((current) =>
        updateUpcomingSignals(
          current,
          mergeUpcomingSignals(current.upcomingRelease.signals, data.signals),
        ),
      );
    }
  };

  const awaitingMusic = awaitingVideoGreeting ||
    (waitingForFirstMusic && activeTrack?.section !== "official-video");
  const displayedTrack = videoGreetingPlaying ? videoGreeting : activeTrack;

  return (
    <main
      className={fireworksActive ? `djcx-page ${newYearStyles.fireworksSurface}` : "djcx-page"}
      data-dj-album-docked={(followAlbumPlayer && showDockedPlayer) || undefined}
    >
      {fireworksActive && <DjCarlosNewYearFireworks />}
      {officialSite && isAlbumDetail && (
        <Link aria-label="Volver a la página principal de DJ Carlos" className={officialStyles.albumBack} href="/">
          <ArrowLeft size={19} aria-hidden="true" />
          Inicio
        </Link>
      )}
      {followAlbumPlayer && showDockedPlayer && albumPlayerHeight > 0 && (
        <div aria-hidden="true" style={{ height: albumPlayerHeight }} />
      )}
      <section
        aria-label={
          videoViewerOpen ? "Reproductor en pantalla completa" : "Reproductor principal"
        }
        className={`djcx-player-strip ${
          (videoGreetingPlaying || activeTrack?.section === "official-video")
            ? "is-video-active"
            : "is-audio-active"
        }${showDockedPlayer ? " is-player-docked" : ""}${
          videoViewerOpen ? " is-video-viewer" : ""
        }`}
        data-dj-video-greeting={videoGreetingPlaying || undefined}
        ref={playerStripRef}
      >
        <div className="djcx-player-shell">
          {(showDockedPlayer || videoViewerOpen) && (
            <div className="djcx-video-viewer-toolbar" aria-label="Controles de la ventana del reproductor">
              {videoViewerOpen ? (
                <button onClick={minimizePlayerViewer} type="button">
                  <Minimize2 size={18} />
                  <span>Minimizar</span>
                </button>
              ) : (
                <button onClick={openPlayerFullscreen} type="button">
                  <Maximize2 size={18} />
                  <span>Pantalla completa</span>
                </button>
              )}
              <button onClick={closePlayerViewer} type="button">
                <X size={18} />
                <span>Cerrar</span>
              </button>
            </div>
          )}
          <div className="djcx-now-playing">
            <Image
              alt="DJ Carlos Jimenez logo"
              className="djcx-now-logo"
              height={54}
              priority
              src={artistLogoUrl}
              width={82}
            />
            <div>
              <span>{videoGreetingPlaying ? videoGreeting?.label : greetingPlaying ? "Saludo navideño" : playbackLabel(snapshot)}</span>
              <strong>{displayedTrack?.title ?? "DJ Carlos Jimenez"}</strong>
              <small>{displayedTrack?.platform ?? "YouTube Music"}</small>
            </div>
          </div>

          <div
            className={
              !videoGreetingPlaying && (playerPausedByUser || awaitingMusic)
                ? "djcx-player-frame is-paused"
                : "djcx-player-frame"
            }
          >
            {greetingPlaying && (
              <div className={seasonStyles.greeting}>
                <strong role="status">Feliz Navidad</strong>
                <button onClick={skipGreeting} type="button">Omitir saludo</button>
              </div>
            )}
            {displayedTrack && (!awaitingMusic || videoGreetingPlaying) && !greetingPlaying && (
              <ProviderPlayer
                key={
                  !officialSite && activeTrack?.id.startsWith("dj-carlos-compilation-")
                    ? `${activeTrack.id}:${playerVersion}`
                    : "dj-carlos-main-player"
                }
                artist={displayedTrack.artist}
                autoPlay={videoGreetingPlaying ? !videoGreetingPaused : autoPlayEnabled && !playerPausedByUser}
                controlChannel={PLAYER_CHANNEL}
                coverUrl={displayedTrack.coverUrl}
                link={displayedTrack.link}
                locale="es"
                onTelemetry={videoGreetingPlaying ? onVideoGreetingTelemetry : handlePlayerTelemetry}
                onYouTubePlayActionNeeded={videoGreeting ? (needed) => {
                  if (needed && videoGreetingPlaying) waitForVideoGreetingPlay();
                } : undefined}
                onTrustedPlaybackRequestReady={(requestPlayback) => {
                  requestPlaybackRef.current = requestPlayback;
                }}
                platform={displayedTrack.platform}
                preserveAutoPlayOnProviderPause
                requireVisibleYouTubePlayback={Boolean(videoGreeting)}
                songLoadedAt={config.updatedAt}
                title={displayedTrack.title}
                youtubePlaybackRevision={officialSite ? playerVersion : undefined}
              />
            )}
            {activeTrack && !greetingPlaying && !videoGreetingPlaying && (playerPausedByUser || awaitingMusic) && (
              <button
                className="djcx-player-paused"
                onClick={playCurrent}
                type="button"
              >
                <Image
                  alt={`${activeTrack.title} cover`}
                  fill
                  sizes="(max-width: 760px) 100vw, 420px"
                  src={activeTrack.coverUrl}
                  unoptimized
                />
                <span>
                  <Play fill="currentColor" size={18} />
                  {awaitingMusic ? "Escuchar saludo y música" : "Pausado"}
                </span>
              </button>
            )}
          </div>

          <div className="djcx-player-controls" aria-label="Controles">
            {videoGreetingPlaying && (
              <button onClick={skipVideoGreeting} type="button">Omitir saludo</button>
            )}
            <button aria-label="Anterior" onClick={() => jumpTrack(-1)} type="button">
              <SkipBack size={17} />
            </button>
            <button
              aria-label={greetingPlaying ? "Omitir saludo y reproducir" : videoGreetingPlaying ? "Reproducir saludo" : "Reproducir"}
              className="djcx-play-button"
              onClick={playCurrent}
              type="button"
            >
              <Play fill="currentColor" size={17} />
              <span>{videoGreetingNeedsPlay || videoGreetingPaused ? "Reproducir saludo" : "Play"}</span>
            </button>
            <button aria-label="Pausar" onClick={pauseCurrent} type="button">
              <Pause size={17} />
            </button>
            <button aria-label="Siguiente" onClick={() => jumpTrack(1)} type="button">
              <SkipForward size={17} />
            </button>
            {activeTrack && (
              <button
                aria-label="Compartir cancion activa"
                onClick={() => void shareActiveTrack()}
                type="button"
              >
                <Share2 size={16} />
              </button>
            )}
            {activeTrack && (
              <a
                aria-label="Abrir en la plataforma"
                href={activeTrack.link}
                rel="noreferrer"
                target="_blank"
              >
                <ExternalLink size={16} />
              </a>
            )}
            <Link
              aria-label="Administrar pagina de DJ Carlos"
              className="djcx-admin-entry"
              href="/DJCarlosJimenez/admin"
              title="Administrar pagina"
            >
              <Settings size={17} />
            </Link>
          </div>
          {shareNotice && (
            <div className="djcx-share-notice" role="status">
              {shareNotice}
            </div>
          )}
        </div>
      </section>
      {followAlbumPlayer && <div aria-hidden="true" ref={albumPlayerEndRef} style={{ height: 1 }} />}

      <section className="djcx-hero">
        {heroDecoration}
        <div className="djcx-hero-copy">
          <span className="djcx-eyebrow">
            <Sparkles size={14} /> Página oficial{officialSite && isAlbumDetail && ` · ${djCarlosCommercialIdentity.artist}`}
          </span>
          <h1>{isAlbumDetail ? album.title : officialSite ? djCarlosCommercialIdentity.artist : "DJ Carlos Jimenez"}</h1>
          <p>{isAlbumDetail ? album.description : album.subtitle}</p>
          {isNewYear && <DjCarlosNewYearCountdown now={now} year={appearance.newYear} fireworks={fireworksActive} />}
          <div className="djcx-hero-actions">
            {!isAlbumDetail && officialSite && (
              <Link href="/tv" prefetch={false}><Video size={17} /> Smart TV</Link>
            )}
            <button onClick={playAlbum} type="button">
              <Disc3 size={17} />
              {isAlbumDetail ? "Reproducir este album" : "Reproducir album"}
            </button>
            <a href="#videos">
              <Video size={17} />
              Videos oficiales
            </a>
            <button onClick={() => void sharePage()} type="button">
              <Share2 size={17} />
              {isAlbumDetail ? "Compartir album" : "Compartir pagina"}
            </button>
            {!isAlbumDetail && !officialSite && (
              <Link href="/DJCarlosJimenez/enlaces" prefetch={false}>
                <Headphones size={17} />
                Enlaces oficiales
              </Link>
            )}
          </div>
          {!isAlbumDetail && officialSite && (
            <section aria-labelledby="dj-platform-links-title" className={platformStyles.panel}>
              <h2 id="dj-platform-links-title">Escúchame en tu plataforma favorita</h2>
              <div className={platformStyles.actions}>
                <div className={platformStyles.platforms}>
                  {[
                    { name: "YouTube Music", href: config.platformLinks.youtubeMusic, icon: <SiYoutubemusic aria-hidden="true" /> },
                    {
                      name: "VerseWideSound",
                      href: config.platformLinks.verseWideSound,
                      icon: <Image alt="" height={54} src={VERSE_WIDE_SOUND_ICON} unoptimized width={81} />,
                    },
                    { name: "Spotify", href: config.platformLinks.spotify, icon: <SiSpotify aria-hidden="true" /> },
                    { name: "Apple Music", href: config.platformLinks.appleMusic, icon: <SiApplemusic aria-hidden="true" /> },
                    { name: "Amazon Music", href: config.platformLinks.amazonMusic, icon: <FaAmazon aria-hidden="true" /> },
                  ].filter(({ href }) => href).map(({ name, href, icon }) => (
                    <a aria-label={name} href={href} key={name} rel="noopener noreferrer" target="_blank" title={name}>
                      {icon}
                    </a>
                  ))}
                </div>
                <Link href="/enlaces">
                  <Headphones size={17} aria-hidden="true" />
                  Enlaces oficiales
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </section>
          )}
        </div>

        <div className="djcx-identity-stage" aria-hidden="true">
          <div className="djcx-logo-stage">
            <Image
              alt=""
              fill
              priority
              sizes="(max-width: 900px) 82vw, 460px"
              src={djCarlosSeasonLogo(theme, appearance) ?? artistLogoUrl}
              unoptimized
            />
            {officialSite && <DjCarlosLogoTrademark />}
          </div>
          {showArtistPortrait && (
            <div className="djcx-portrait-stage">
              <Image
                alt=""
                fill
                priority
                sizes="(max-width: 900px) 52vw, 210px"
                src={artistPortraitUrl}
                unoptimized
              />
            </div>
          )}
        </div>
      </section>

      <section className="djcx-taste-bar" aria-label="Explorar por gusto">
        <span>Que quieres escuchar?</span>
        <div>
          <button
            aria-pressed={!selectedRhythm}
            className={!selectedRhythm ? "is-active" : ""}
            onClick={clearRhythmFilter}
            type="button"
          >
            Todos
          </button>
          {moodFilters.map((mood) => (
            <button
              aria-pressed={
                selectedRhythm
                  ? sameDjCarlosRhythm(selectedRhythm, mood)
                  : false
              }
              className={
                selectedRhythm && sameDjCarlosRhythm(selectedRhythm, mood)
                  ? "is-active"
                  : ""
              }
              key={mood}
              onClick={() => selectRhythm(mood)}
              type="button"
            >
              {mood}
            </button>
          ))}
        </div>
      </section>

      <section className="djcx-feature-grid">
        <article className="djcx-album-panel">
          <AlbumCase album={album} />
          <div>
            <span>{album.badge}</span>
            <h2>{album.title}</h2>
            <p>{album.description}</p>
            <div className="djcx-panel-actions">
              <button onClick={playAlbum} type="button">
                <Play fill="currentColor" size={16} />
                Empezar por el album
              </button>
              <button
                aria-label={`Compartir album ${album.title}`}
                onClick={() => void shareAlbum(album)}
                title="Compartir album"
                type="button"
              >
                <Share2 size={16} />
              </button>
              {album.link && (
                <button
                  aria-label={`Compartir link original de ${album.title}`}
                  onClick={() => void shareOriginalAlbum(album)}
                  title="Compartir link original"
                  type="button"
                >
                  <Link2 size={16} />
                </button>
              )}
            </div>
          </div>
        </article>

        <ArtistInstallPanel logoUrl={artistLogoUrl} />

        <article className="djcx-quick-stats">
          <div>
            <strong>{albumTracks.length}</strong>
            <span>{isAlbumDetail ? "Canciones" : "Album actual"}</span>
          </div>
          <div>
            <strong>{topTenTracks.length}</strong>
            <span>Top Ten</span>
          </div>
          <div>
            <strong>{officialVideos.length}</strong>
            <span>Videos</span>
          </div>
        </article>
      </section>

      {!isAlbumDetail && upcomingRelease.enabled && (
        <UpcomingReleaseCard
          following={followingUpcoming}
          logoUrl={artistLogoUrl}
          onFollow={() => void recordUpcomingFollow()}
          onPreviewPlaybackStart={pauseCurrent}
          onReact={(reaction) => void recordUpcomingReaction(reaction)}
          release={upcomingRelease}
          selectedReactions={selectedUpcomingReactions}
        />
      )}

      {!isAlbumDetail && (
        <AlbumLibrary
          activeAlbumId={album.id}
          albums={visibleAlbums}
          onShareAlbum={(targetAlbum) => void shareAlbum(targetAlbum)}
          serverAlbumSlugs={serverAlbumSlugs}
          trackCounts={albumTrackCounts}
          usingLocalDraft={usingLocalDraft}
        />
      )}

      {!isAlbumDetail && compilations.length > 0 && (
        <CompilationsSection
          compilations={compilations}
          onPlay={playCompilation}
          onShare={(compilation) => void shareCompilation(compilation)}
        />
      )}

      {isAlbumDetail && (
        <TrackSection
          heading={album.title}
          kicker="Canciones del album"
          onPlayAll={playAlbum}
          onPlayTrack={playOfficialVideoTrack}
          onShareOriginalTrack={(track) => void shareOriginalTrack(track)}
          onShareTrack={(track) => void shareTrack(track)}
          tracks={visibleAlbumTracks}
        />
      )}

      {!isAlbumDetail && (
        <VideosSection
          allTracksCount={officialVideos.length}
          onPlayFirstVideo={playFirstVideo}
          onPlayTrack={playOfficialVideoTrack}
          onSelectRhythm={selectVideoRhythm}
          onSortMode={setVideoSortMode}
          onShareOriginalTrack={(track) => void shareOriginalTrack(track)}
          onShareTrack={(track) => void shareTrack(track)}
          playCounts={videoPlayCounts}
          rhythms={videoRhythms}
          selectedRhythm={selectedVideoRhythm}
          sortMode={videoSortMode}
          tracks={orderedOfficialVideos}
        />
      )}

      <TopTenSection
        expanded={showTopTenList}
        onPlayAll={playFirstTopTen}
        onPlayTrack={playTrack}
        onShareOriginalTrack={(track) => void shareOriginalTrack(track)}
        onShareTrack={(track) => void shareTrack(track)}
        onToggle={() => setShowTopTenList((current) => !current)}
        tracks={visibleTopTenTracks}
      />

      {isAlbumDetail && (
        <VideosSection
          allTracksCount={officialVideos.length}
          onPlayFirstVideo={playFirstVideo}
          onPlayTrack={playTrack}
          onSelectRhythm={selectVideoRhythm}
          onSortMode={setVideoSortMode}
          onShareOriginalTrack={(track) => void shareOriginalTrack(track)}
          onShareTrack={(track) => void shareTrack(track)}
          playCounts={videoPlayCounts}
          rhythms={videoRhythms}
          selectedRhythm={selectedVideoRhythm}
          sortMode={videoSortMode}
          tracks={orderedOfficialVideos}
        />
      )}

      <footer className="djcx-footer">
        {isAlbumDetail && <Link href={officialSite ? "/" : "/DJCarlosJimenez"}>Volver a la pagina principal</Link>}
        <Link href="/DJCarlosJimenez/admin">Panel artista</Link>
        <Link href="/guest?localPreview=1">Explorar First Listen</Link>
        <a
          href="https://www.youtube.com/results?search_query=DJ+Carlos+Jimenez+Compositor"
          rel="noreferrer"
          target="_blank"
        >
          Buscar en YouTube
        </a>
        {officialSite && <DjCarlosRightsNotice />}
      </footer>
      {followAlbumPlayer && showDockedPlayer && albumDockHeight > 0 && (
        <div aria-hidden="true" style={{ height: albumDockHeight }} />
      )}
    </main>
  );
}

function UpcomingReleaseCard({
  following,
  logoUrl,
  onFollow,
  onPreviewPlaybackStart,
  onReact,
  release,
  selectedReactions,
}: {
  following: boolean;
  logoUrl: string;
  onFollow: () => void;
  onPreviewPlaybackStart: () => void;
  onReact: (reaction: DjCarlosUpcomingReactionKey) => void;
  release: DjCarlosUpcomingRelease;
  selectedReactions: DjCarlosUpcomingReactionKey[];
}) {
  const tracks = release.tracks;
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const advancedPreviewIdRef = useRef("");
  const [activePreviewId, setActivePreviewId] = useState("");
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewCurrentTime, setPreviewCurrentTime] = useState(0);
  const previewsVisible =
    release.showPreviewClips &&
    !(
      release.hidePreviewClipsWhenAvailable &&
      upcomingReleaseLooksAvailable(release.status)
    );
  const previewByTitle = useMemo(
    () => new Map(
      release.previewClips
        .filter((clip) => clip.enabled)
        .map((clip) => [upcomingPreviewTitleKey(clip.title), clip]),
    ),
    [release.previewClips],
  );
  const orderedPreviews = useMemo(
    () => tracks
      .map((track) => previewByTitle.get(upcomingPreviewTitleKey(track)))
      .filter((clip): clip is DjCarlosUpcomingPreviewClip => Boolean(clip)),
    [previewByTitle, tracks],
  );
  const activePreview = release.previewClips.find(
    (clip) => clip.id === activePreviewId,
  );

  useEffect(() => {
    const audio = previewAudioRef.current;
    return () => {
      audio?.pause();
    };
  }, []);

  useEffect(() => {
    const pauseForAnotherPlayer = (event: Event) => {
      const playerId = (
        event as CustomEvent<{ playerId?: string }>
      ).detail?.playerId;
      if (!playerId || playerId === PREVIEW_PLAYER_ID) return;
      previewAudioRef.current?.pause();
    };

    window.addEventListener(ACTIVE_PLAYBACK_EVENT, pauseForAnotherPlayer);
    return () => {
      window.removeEventListener(
        ACTIVE_PLAYBACK_EVENT,
        pauseForAnotherPlayer,
      );
    };
  }, []);

  const handlePreviewPlay = () => {
    onPreviewPlaybackStart();
    setPreviewPlaying(true);
    window.dispatchEvent(
      new CustomEvent(ACTIVE_PLAYBACK_EVENT, {
        detail: { playerId: PREVIEW_PLAYER_ID },
      }),
    );
  };

  const playPreview = async (
    clip: DjCarlosUpcomingPreviewClip,
    resetAdvanceGuard = true,
  ) => {
    const audio = previewAudioRef.current;
    if (!audio) return;
    if (resetAdvanceGuard) advancedPreviewIdRef.current = "";

    audio.pause();
    audio.src = previewClipUrl(clip.id);
    audio.currentTime = 0;
    audio.load();
    setActivePreviewId(clip.id);
    setPreviewCurrentTime(0);
    onPreviewPlaybackStart();
    try {
      await audio.play();
      setPreviewPlaying(true);
    } catch {
      setPreviewPlaying(false);
    }
  };

  const togglePreview = async (clip: DjCarlosUpcomingPreviewClip) => {
    const audio = previewAudioRef.current;
    if (!audio) return;

    if (activePreviewId === clip.id) {
      if (!audio.paused) {
        audio.pause();
        setPreviewPlaying(false);
        return;
      }
      if (audio.currentTime >= clip.durationSeconds - 0.1) {
        audio.currentTime = 0;
        setPreviewCurrentTime(0);
      }
      advancedPreviewIdRef.current = "";
      onPreviewPlaybackStart();
      try {
        await audio.play();
        setPreviewPlaying(true);
      } catch {
        setPreviewPlaying(false);
      }
      return;
    }

    await playPreview(clip);
  };

  const playNextPreview = () => {
    if (!activePreviewId) return;
    if (advancedPreviewIdRef.current === activePreviewId) return;
    advancedPreviewIdRef.current = activePreviewId;
    const index = orderedPreviews.findIndex(
      (clip) => clip.id === activePreviewId,
    );
    const nextClip = index >= 0 ? orderedPreviews[index + 1] : undefined;
    if (nextClip) {
      void playPreview(nextClip, false);
      return;
    }
    setPreviewPlaying(false);
  };

  const updatePreviewTime = () => {
    const audio = previewAudioRef.current;
    if (!audio || !activePreview) return;
    const limit = activePreview.durationSeconds;
    if (audio.currentTime >= limit) {
      audio.pause();
      audio.currentTime = limit;
      setPreviewCurrentTime(limit);
      setPreviewPlaying(false);
      playNextPreview();
      return;
    }
    setPreviewCurrentTime(audio.currentTime);
  };

  return (
    <section className="djcx-upcoming-section" aria-label="Proximo lanzamiento">
      <article className="djcx-upcoming-card">
        <div className="djcx-upcoming-art">
          <Image
            alt={`Portada de ${release.title}`}
            fill
            sizes="(max-width: 760px) 86vw, 220px"
            src={release.coverUrl || logoUrl}
            unoptimized
          />
          <span>{release.status}</span>
        </div>

        <div className="djcx-upcoming-copy">
          <span className="djcx-eyebrow">
            <Sparkles size={14} /> {release.badge}
          </span>
          <h2>{release.title}</h2>
          <p>{release.note}</p>
          {tracks.length > 0 && (
            <div className="djcx-upcoming-tracks">
              <strong>
                {previewsVisible && release.previewClips.some((clip) => clip.enabled)
                  ? "Posibles canciones · adelantos exclusivos"
                  : "Posibles canciones"}
              </strong>
              <ol>
                {tracks.map((track, index) => {
                  const clip = previewsVisible
                    ? previewByTitle.get(upcomingPreviewTitleKey(track))
                    : undefined;
                  const active = clip?.id === activePreviewId;
                  const currentTime = active ? previewCurrentTime : 0;
                  const progress = clip
                    ? Math.min(100, (currentTime / clip.durationSeconds) * 100)
                    : 0;
                  return (
                    <li
                      className={clip ? "has-preview" : undefined}
                      key={`${track}-${index}`}
                    >
                      <span>{track}</span>
                      {clip && (
                        <button
                          aria-label={`${active && previewPlaying ? "Pausar" : "Escuchar"} adelanto de ${track}`}
                          onClick={() => void togglePreview(clip)}
                          type="button"
                        >
                          {active && previewPlaying ? (
                            <Pause fill="currentColor" size={13} />
                          ) : (
                            <Play fill="currentColor" size={13} />
                          )}
                          <span>{active && previewPlaying ? "Pausar" : "Adelanto"}</span>
                          <small>
                            {formatPreviewTime(currentTime)} / {formatPreviewTime(clip.durationSeconds)}
                          </small>
                          <i aria-hidden="true">
                            <b style={{ width: `${progress}%` }} />
                          </i>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ol>
              <audio
                onEnded={playNextPreview}
                onPause={() => setPreviewPlaying(false)}
                onPlay={handlePreviewPlay}
                onTimeUpdate={updatePreviewTime}
                preload="metadata"
                ref={previewAudioRef}
              />
            </div>
          )}
        </div>

        <div className="djcx-upcoming-engagement">
          <button
            disabled={following}
            onClick={onFollow}
            type="button"
          >
            <Bell size={16} />
            {following ? "Siguiendo" : "Seguir progreso"}
          </button>
          <small>{release.signals.followers} siguiendo este avance</small>

          <div className="djcx-upcoming-reactions">
            {UPCOMING_REACTIONS.map((reaction) => {
              const reacted = selectedReactions.includes(reaction.key);
              return (
                <button
                  aria-label={`${reaction.label}: ${release.signals.reactions[reaction.key]}`}
                  data-counted={reacted ? "true" : "false"}
                  key={reaction.key}
                  onClick={() => onReact(reaction.key)}
                  title={
                    reacted
                      ? `${reaction.label} ya contado en este dispositivo`
                      : reaction.label
                  }
                  type="button"
                >
                  {reaction.key === "favorite" ? (
                    <Heart size={15} />
                  ) : (
                    <MessageCircle size={15} />
                  )}
                  <span>{reaction.label}</span>
                  <strong>{release.signals.reactions[reaction.key]}</strong>
                </button>
              );
            })}
          </div>
          <small className="djcx-upcoming-reaction-note">
            Cada opcion suma una vez por dispositivo.
          </small>
        </div>
      </article>
    </section>
  );
}

function AlbumLibrary({
  activeAlbumId,
  albums,
  onShareAlbum,
  serverAlbumSlugs,
  trackCounts,
  usingLocalDraft,
}: {
  activeAlbumId: string;
  albums: DjCarlosAlbum[];
  onShareAlbum: (album: DjCarlosAlbum) => void;
  serverAlbumSlugs: Set<string>;
  trackCounts: Map<string, number>;
  usingLocalDraft: boolean;
}) {
  return (
    <section className="djcx-list-section djcx-album-library" id="albumes">
      <div className="djcx-section-heading">
        <div>
          <span>
            <Disc3 size={14} /> Biblioteca
          </span>
          <h2>Albumes principales</h2>
        </div>
      </div>

      <div className="djcx-album-library-grid">
        {albums.map((album) => {
          const href =
            usingLocalDraft && !serverAlbumSlugs.has(album.slug)
              ? `/DJCarlosJimenez/album/${album.slug}?localPreview=1`
              : `/DJCarlosJimenez/album/${album.slug}`;

          return (
            <article
              className={
                album.id === activeAlbumId
                  ? "djcx-album-card-shell is-active"
                  : "djcx-album-card-shell"
              }
              key={album.id}
            >
              <Link
                className="djcx-album-card"
                href={href}
              >
                <AlbumCase album={album} compact />
                <div>
                  <span>{album.badge}</span>
                  <strong>{album.title}</strong>
                  <small>{album.mood} / {trackCounts.get(album.id) ?? 0} canciones</small>
                </div>
                <em>
                  Abrir album <ExternalLink size={13} />
                </em>
              </Link>
              <button
                aria-label={`Compartir album ${album.title}`}
                className="djcx-album-share"
                onClick={() => onShareAlbum(album)}
                title="Compartir album"
                type="button"
              >
                <Share2 size={15} />
              </button>
            </article>
          );
        })}
        {!albums.length && (
          <p className="djcx-empty">No hay albumes con este ritmo todavia.</p>
        )}
      </div>
    </section>
  );
}

function AlbumCase({
  album,
  compact = false,
}: {
  album: DjCarlosAlbum;
  compact?: boolean;
}) {
  return (
    <div
      className={compact ? "djcx-cd-case djcx-cd-case-small" : "djcx-cd-case"}
      aria-label={`Portada de ${album.title}`}
    >
      <div className="djcx-cd-spine">DJ CARLOS JIMENEZ</div>
      <div className="djcx-cd-cover">
        <Image
          alt={`Portada de ${album.title}`}
          fill
          priority
          sizes="(max-width: 700px) 68vw, 220px"
          src={album.coverUrl}
          unoptimized
        />
      </div>
      <div className="djcx-cd-disc" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}

function ArtistInstallPanel({ logoUrl }: { logoUrl: string }) {
  return (
    <article className="djcx-install-panel">
      <Image alt="" height={72} src={logoUrl} width={72} />
      <div>
        <span>
          <Smartphone size={14} /> App directa
        </span>
        <h2>Acceso directo DJ Carlos</h2>
        <p>Instala un acceso directo con el logo de DJ Carlos para entrar facil y rapido a esta pagina.</p>
        <PwaInstallButton
          className="djcx-install-button"
          label="Instalar DJ Carlos"
          locale="es"
        />
      </div>
    </article>
  );
}

function VideosSection({
  allTracksCount,
  onPlayFirstVideo,
  onPlayTrack,
  onSelectRhythm,
  onSortMode,
  onShareOriginalTrack,
  onShareTrack,
  playCounts,
  rhythms,
  selectedRhythm,
  sortMode,
  tracks,
}: {
  allTracksCount: number;
  onPlayFirstVideo: () => void;
  onPlayTrack: (trackId: string) => void;
  onSelectRhythm: (rhythm: string) => void;
  onSortMode: (mode: DjCarlosVideoSortMode) => void;
  onShareOriginalTrack: (track: DjCarlosTrack) => void;
  onShareTrack: (track: DjCarlosTrack) => void;
  playCounts: DjCarlosVideoPlayCounts;
  rhythms: string[];
  selectedRhythm: string;
  sortMode: DjCarlosVideoSortMode;
  tracks: DjCarlosTrack[];
}) {
  return (
    <section className="djcx-list-section djcx-video-section" id="videos">
      <div className="djcx-section-heading">
        <div>
          <span>
            <Video size={14} /> Videos oficiales
          </span>
          <h2>Videos musicales oficiales</h2>
          <p className="djcx-video-count">
            {tracks.length} {tracks.length === 1 ? "video disponible" : "videos disponibles"}
            {selectedRhythm ? ` de ${allTracksCount} en total` : ""}
          </p>
        </div>
        <button disabled={!tracks.length} onClick={onPlayFirstVideo} type="button">
          <Play fill="currentColor" size={16} />
          Reproducir seleccion
        </button>
      </div>

      <div className="djcx-video-toolbar" aria-label="Filtros de videos oficiales">
        <div className="djcx-video-filters">
          <span>Estilo</span>
          <div>
            <button
              aria-pressed={!selectedRhythm}
              className={!selectedRhythm ? "is-active" : ""}
              onClick={() => onSelectRhythm("")}
              type="button"
            >
              Todos
            </button>
            {rhythms.map((rhythm) => {
              const active = sameDjCarlosRhythm(selectedRhythm, rhythm);
              return (
                <button
                  aria-pressed={active}
                  className={active ? "is-active" : ""}
                  key={rhythm}
                  onClick={() => onSelectRhythm(rhythm)}
                  type="button"
                >
                  {rhythm}
                </button>
              );
            })}
          </div>
        </div>
        <div className="djcx-video-sort" aria-label="Ordenar videos">
          <span>Orden</span>
          <div>
            <button
              aria-pressed={sortMode === "official"}
              className={sortMode === "official" ? "is-active" : ""}
              onClick={() => onSortMode("official")}
              type="button"
            >
              Orden oficial
            </button>
            <button
              aria-pressed={sortMode === "popular"}
              className={sortMode === "popular" ? "is-active" : ""}
              onClick={() => onSortMode("popular")}
              type="button"
            >
              Mas reproducidos
            </button>
          </div>
        </div>
      </div>

      <div className="djcx-video-grid">
        {tracks.map((track) => (
          <article className="djcx-video-card" key={track.id}>
            <button
              className="djcx-video-card-main"
              onClick={() => onPlayTrack(track.id)}
              type="button"
            >
              <span>
                <Image
                  alt={`${track.title} cover`}
                  fill
                  sizes="(max-width: 700px) 92vw, 320px"
                  src={track.coverUrl}
                  unoptimized
                />
                <Play fill="currentColor" size={20} />
              </span>
              <strong>{track.title}</strong>
              <small className="djcx-video-card-meta">
                <span>{track.mood}</span>
                {sortMode === "popular" && (
                  <span>
                    {playCounts[track.id]?.recent ?? 0} reproducciones recientes
                  </span>
                )}
              </small>
            </button>
            <div className="djcx-video-actions">
              <button
                aria-label={`Compartir ${track.title} desde la pagina DJ Carlos`}
                onClick={() => onShareTrack(track)}
                title="Compartir desde la pagina"
                type="button"
              >
                <Share2 size={14} />
              </button>
              <button
                aria-label={`Compartir link original de ${track.title}`}
                onClick={() => onShareOriginalTrack(track)}
                title="Compartir link original"
                type="button"
              >
                <Link2 size={14} />
              </button>
            </div>
          </article>
        ))}
        {!tracks.length && (
          <p className="djcx-empty">
            No hay videos disponibles en este estilo todavia.
          </p>
        )}
      </div>
    </section>
  );
}

function CompilationsSection({
  compilations,
  onPlay,
  onShare,
}: {
  compilations: DjCarlosCompilation[];
  onPlay: (
    compilation: DjCarlosCompilation,
    compilationTrackId?: string,
  ) => void;
  onShare: (compilation: DjCarlosCompilation) => void;
}) {
  return (
    <section className="djcx-list-section djcx-compilations-section">
      <div className="djcx-section-heading">
        <div>
          <span><ListMusic size={14} /> Selecciones especiales</span>
          <h2>Listas y compilaciones</h2>
          <p className="djcx-video-count">
            Colecciones completas para reproducir sin cambiar Top Ten.
          </p>
        </div>
      </div>
      <div className="djcx-compilation-grid">
        {compilations.map((compilation) => (
          <article
            className="djcx-compilation-card"
            id={`compilacion-${compilation.id}`}
            key={compilation.id}
          >
            <div className="djcx-compilation-art">
              <Image
                alt={`Portada de ${compilation.title}`}
                fill
                sizes="(max-width: 760px) 86vw, 220px"
                src={compilation.coverUrl}
                unoptimized
              />
              <span>{compilation.mood}</span>
            </div>
            <div className="djcx-compilation-copy">
              <small>Compilacion</small>
              <h3>{compilation.title}</h3>
              {compilation.description && <p>{compilation.description}</p>}
              {compilation.tracks.length > 0 && (
                <details className="djcx-compilation-tracks">
                  <summary>
                    Ver canciones ({compilation.tracks.length})
                  </summary>
                  <ol>
                    {compilation.tracks.map((track, index) => (
                      <li key={track.id}>
                        <button
                          disabled={!isPlayableDjCarlosLink(track.link)}
                          onClick={() => onPlay(compilation, track.id)}
                          type="button"
                        >
                          <Play fill="currentColor" size={12} />
                          <span>
                            {index + 1}. {track.title}
                            <small>{track.mood}</small>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              <div className="djcx-compilation-actions">
                <button onClick={() => onPlay(compilation)} type="button">
                  <Play fill="currentColor" size={15} /> Reproducir lista
                </button>
                <button
                  aria-label={`Compartir ${compilation.title}`}
                  onClick={() => onShare(compilation)}
                  title="Compartir compilacion"
                  type="button"
                >
                  <Share2 size={15} />
                </button>
                {isPlayableDjCarlosLink(compilation.link) && (
                  <a
                    aria-label={`Abrir ${compilation.title} en la plataforma`}
                    href={compilation.link}
                    rel="noreferrer"
                    target="_blank"
                    title="Abrir playlist original"
                  >
                    <ExternalLink size={15} />
                  </a>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function TopTenSection({
  expanded,
  onPlayAll,
  onPlayTrack,
  onShareOriginalTrack,
  onShareTrack,
  onToggle,
  tracks,
}: {
  expanded: boolean;
  onPlayAll: () => void;
  onPlayTrack: (trackId: string) => void;
  onShareOriginalTrack: (track: DjCarlosTrack) => void;
  onShareTrack: (track: DjCarlosTrack) => void;
  onToggle: () => void;
  tracks: DjCarlosTrack[];
}) {
  const featuredTrack = tracks[0];

  return (
    <section className="djcx-list-section djcx-top-ten-section">
      <div className="djcx-section-heading">
        <div>
          <span>
            <ListMusic size={14} /> Favoritas para reproducir
          </span>
          <h2>Top Ten</h2>
        </div>
      </div>

      <div
        className={
          featuredTrack
            ? "djcx-top-ten-summary"
            : "djcx-top-ten-summary is-empty"
        }
      >
        {featuredTrack && (
          <span>
            <Image
              alt={`${featuredTrack.title} cover`}
              fill
              sizes="72px"
              src={featuredTrack.coverUrl}
              unoptimized
            />
          </span>
        )}
        <div>
          <strong>{tracks.length} canciones seleccionadas</strong>
          <small>
            {featuredTrack
              ? `Empieza con ${featuredTrack.title} o abre la lista completa.`
              : "No hay canciones en esta seleccion todavia."}
          </small>
        </div>
        <div className="djcx-top-ten-actions">
          <button onClick={onPlayAll} type="button">
            <Play fill="currentColor" size={16} />
            Reproducir
          </button>
          <button onClick={onToggle} type="button">
            <ListMusic size={16} />
            {expanded ? "Ocultar lista" : "Ver Top Ten"}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="djcx-track-list">
          {tracks.map((track, index) => (
            <TrackRow
              index={index + 1}
              key={track.id}
              onPlay={() => onPlayTrack(track.id)}
              onShare={() => onShareTrack(track)}
              onShareOriginal={() => onShareOriginalTrack(track)}
              track={track}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function TrackSection({
  heading,
  kicker,
  onPlayAll,
  onPlayTrack,
  onShareOriginalTrack,
  onShareTrack,
  tracks,
}: {
  heading: string;
  kicker: string;
  onPlayAll: () => void;
  onPlayTrack: (trackId: string) => void;
  onShareOriginalTrack: (track: DjCarlosTrack) => void;
  onShareTrack: (track: DjCarlosTrack) => void;
  tracks: DjCarlosTrack[];
}) {
  return (
    <section className="djcx-list-section">
      <div className="djcx-section-heading">
        <div>
          <span>
            <ListMusic size={14} /> {kicker}
          </span>
          <h2>{heading}</h2>
        </div>
        <button onClick={onPlayAll} type="button">
          <Play fill="currentColor" size={16} />
          Reproducir
        </button>
      </div>

      <div className="djcx-track-list">
        {tracks.map((track, index) => (
          <TrackRow
            index={index + 1}
            key={track.id}
            onPlay={() => onPlayTrack(track.id)}
            onShare={() => onShareTrack(track)}
            onShareOriginal={() => onShareOriginalTrack(track)}
            track={track}
          />
        ))}
        {!tracks.length && (
          <p className="djcx-empty">No hay canciones con este ritmo todavia.</p>
        )}
      </div>
    </section>
  );
}

function TrackRow({
  index,
  onPlay,
  onShare,
  onShareOriginal,
  track,
}: {
  index: number;
  onPlay: () => void;
  onShare: () => void;
  onShareOriginal: () => void;
  track: DjCarlosTrack;
}) {
  return (
    <article className="djcx-track-row">
      <button
        aria-label={`Reproducir ${track.title}`}
        className="djcx-track-play"
        onClick={onPlay}
        type="button"
      >
        <Play fill="currentColor" size={16} />
      </button>
      <span className="djcx-track-number">{String(index).padStart(2, "0")}</span>
      <Image
        alt={`${track.title} cover`}
        className="djcx-track-cover"
        height={58}
        src={track.coverUrl}
        unoptimized
        width={58}
      />
      <div className="djcx-track-copy">
        <strong>{track.title}</strong>
        <small>
          {labelForDjCarlosTrackSection(track.section)} / {track.subtitle} / {track.mood}
        </small>
      </div>
      <span className="djcx-track-badge">{track.badge}</span>
      <div className="djcx-track-tools">
        <button
          aria-label={`Compartir ${track.title} desde la pagina DJ Carlos`}
          onClick={onShare}
          title="Compartir desde la pagina"
          type="button"
        >
          <Share2 size={14} />
        </button>
        <button
          aria-label={`Compartir link original de ${track.title}`}
          onClick={onShareOriginal}
          title="Compartir link original"
          type="button"
        >
          <Link2 size={14} />
        </button>
      </div>
    </article>
  );
}

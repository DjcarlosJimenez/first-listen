"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Disc3,
  Download,
  Film,
  Home,
  ListMusic,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  RotateCw,
  SkipBack,
  SkipForward,
  Sparkles,
  Trophy,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ProviderPlayer, type ProviderTelemetrySnapshot } from "@/components/provider-player";
import { usePwaInstall } from "@/components/pwa-install-prompt";
import { DjCarlosFireworksControl, DjCarlosNewYearCountdown, DjCarlosNewYearFireworks } from "@/components/dj-carlos-new-year";
import { DjCarlosSnowfall } from "@/components/dj-carlos-snowfall";
import { useDjCarlosVideoGreeting } from "@/components/use-dj-carlos-video-greeting";
import { djCarlosVideoGreeting } from "@/lib/dj-carlos-video-greeting";
import { DjCarlosLogoTrademark, DjCarlosRightsNotice } from "@/components/dj-carlos-commercial-brand";
import { djCarlosCommercialIdentity } from "@/lib/dj-carlos-commercial-identity";
import {
  detectDjCarlosPlatform,
  isPlayableDjCarlosLink,
  type DjCarlosAlbum,
  type DjCarlosCompilation,
  type DjCarlosPageConfig,
  type DjCarlosTrack,
} from "@/lib/dj-carlos-page";
import { djCarlosSeasonLogo, type DjCarlosSeason, type DjCarlosSeasonAppearance } from "@/lib/dj-carlos-seasonal";
import { dispatchWorkspaceV2PlaybackCommand } from "@/lib/workspace-v2";
import styles from "@/app/DJCarlosJimenez/tv/tv.module.css";
import newYearStyles from "./dj-carlos-new-year.module.css";

type TvView = "inicio" | "albumes" | "canciones" | "top-ten" | "videos" | "listas";

type TvPlayable = {
  id: string;
  title: string;
  subtitle: string;
  coverUrl: string;
  link: string;
  kind: "audio" | "video";
};

type TvCard =
  | ({ action: "play" } & TvPlayable)
  | {
      action: "album";
      id: string;
      title: string;
      subtitle: string;
      coverUrl: string;
    }
  | {
      action: "compilation";
      id: string;
      title: string;
      subtitle: string;
      coverUrl: string;
    };

type TvTrack = Pick<DjCarlosTrack, "id" | "albumId" | "section" | "title" | "subtitle" | "mood" | "coverUrl" | "link">;
type TvCompilationTrack = Pick<DjCarlosCompilation["tracks"][number], "id" | "title" | "link">;
type TvCompilation = Pick<DjCarlosCompilation, "id" | "enabled" | "title" | "description" | "coverUrl"> & { tracks: TvCompilationTrack[] };
type TvConfig = Pick<DjCarlosPageConfig, "album" | "albums" | "primaryPlayback" | "updatedAt"> & {
  identity: Pick<DjCarlosPageConfig["identity"], "logoUrl" | "portraitUrl">;
  tracks: TvTrack[];
  compilations: TvCompilation[];
};

const CHANNEL = "dj-carlos-tv";
const PAGE_SIZE = 8;
const TV_GREETING_START_TIMEOUT_MS = 15_000;
const CHRISTMAS_LIGHTS = ["#ffc876", "#ff788d", "#81eeed", "#a6dcff"];

function tvArtwork(src: string) {
  if (/^\/artist\/dj-carlos-jimenez\/logo\.png(?:\?|$)/.test(src)) {
    return "/artist/dj-carlos-jimenez/logo-tv-v1.png";
  }
  if (/^\/artist\/dj-carlos-jimenez\/portrait\.png(?:\?|$)/.test(src)) {
    return "/artist/dj-carlos-jimenez/portrait-tv-v1.jpg";
  }
  return src.replace(/^(https:\/\/i\.ytimg\.com\/vi\/[\w-]+\/)(?:hqdefault|sddefault|maxresdefault)\.jpg$/, "$1mqdefault.jpg");
}

const REMOTE_KEY_CODES: Record<number, string> = {
  13: "Enter",
  19: "MediaPause",
  37: "ArrowLeft",
  38: "ArrowUp",
  39: "ArrowRight",
  40: "ArrowDown",
  412: "MediaRewind",
  415: "MediaPlay",
  417: "MediaFastForward",
  461: "Back",
  10009: "Back",
  10252: "MediaPlayPause",
};

const NAV_ITEMS: Array<{ id: TvView; label: string; icon: typeof Home }> = [
  { id: "inicio", label: "Inicio", icon: Home },
  { id: "albumes", label: "Álbumes", icon: Disc3 },
  { id: "canciones", label: "Canciones", icon: Music2 },
  { id: "top-ten", label: "Top Ten", icon: Trophy },
  { id: "videos", label: "Videos", icon: Film },
  { id: "listas", label: "Listas", icon: ListMusic },
];

function playableFromTrack(track: TvTrack): TvPlayable {
  return {
    id: track.id,
    title: track.title,
    subtitle: track.subtitle || track.mood || "DJ Carlos Jimenez",
    coverUrl: track.coverUrl,
    link: track.link,
    kind: track.section === "official-video" ? "video" : "audio",
  };
}

function playableFromAlbum(album: DjCarlosAlbum): TvPlayable {
  return {
    id: `album-${album.id}`,
    title: album.title,
    subtitle: album.subtitle || album.mood || "Álbum",
    coverUrl: album.coverUrl,
    link: album.link,
    kind: "audio",
  };
}

function playableFromCompilation(compilation: TvCompilation, track: TvCompilationTrack): TvPlayable {
  return {
    id: `compilation-${compilation.id}-${track.id}`,
    title: track.title,
    subtitle: compilation.title,
    coverUrl: compilation.coverUrl,
    link: track.link,
    kind: "audio",
  };
}

function closestDirectionalTarget(current: HTMLElement, candidates: HTMLElement[], key: string) {
  const currentRect = current.getBoundingClientRect();
  const currentX = currentRect.left + currentRect.width / 2;
  const currentY = currentRect.top + currentRect.height / 2;

  return candidates
    .filter((candidate) => candidate !== current)
    .map((candidate) => {
      const rect = candidate.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const dx = x - currentX;
      const dy = y - currentY;
      const allowed =
        (key === "ArrowRight" && dx > 8) ||
        (key === "ArrowLeft" && dx < -8) ||
        (key === "ArrowDown" && dy > 8) ||
        (key === "ArrowUp" && dy < -8);
      if (!allowed) return null;
      const primary = key === "ArrowLeft" || key === "ArrowRight" ? Math.abs(dx) : Math.abs(dy);
      const secondary = key === "ArrowLeft" || key === "ArrowRight" ? Math.abs(dy) : Math.abs(dx);
      return { candidate, score: primary + secondary * 2.4 };
    })
    .filter((entry): entry is { candidate: HTMLElement; score: number } => Boolean(entry))
    .sort((left, right) => left.score - right.score)[0]?.candidate;
}

type TvWindow = Window & { firstListenTvRemote?: (key: string) => boolean };

export function DjCarlosTvPage({
  config,
  nativeApp = false,
  now,
  officialSite = false,
  season,
  appearance,
}: {
  config: TvConfig;
  nativeApp?: boolean;
  now: number;
  officialSite?: boolean;
  season: DjCarlosSeason;
  appearance: DjCarlosSeasonAppearance;
}) {
  const { snow } = appearance;
  const fireworksActive = season === "ano-nuevo" && appearance.fireworks;
  const videoGreeting = djCarlosVideoGreeting(season, (officialSite || nativeApp) &&
    (season === "ano-nuevo" ? appearance.newYearGreeting : appearance.greeting), appearance.newYear);
  const {
    onVideoGreetingTelemetry,
    pauseVideoGreeting,
    playAfterVideoGreeting,
    resumeVideoGreeting,
    skipVideoGreeting,
    tryAutomaticVideoGreeting,
    videoGreetingNeedsPlay,
    videoGreetingPaused,
    videoGreetingPlaying,
    waitForVideoGreetingPlay,
  } = useDjCarlosVideoGreeting(videoGreeting?.id, TV_GREETING_START_TIMEOUT_MS);
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [view, setView] = useState<TvView>("inicio");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const { installed, installing, installPromptChecked, nativePromptAvailable, requestInstall } = usePwaInstall();
  const canSaveFavorite = officialSite && !nativeApp && !installed && installPromptChecked && !nativePromptAvailable;
  const [favoriteHelpOpen, setFavoriteHelpOpen] = useState(false);
  const [selectedAlbumId, setSelectedAlbumId] = useState("");
  const [selectedCompilationId, setSelectedCompilationId] = useState("");
  const [started, setStarted] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [continuous, setContinuous] = useState(true);
  const [playerVersion, setPlayerVersion] = useState(0);
  const [snapshot, setSnapshot] = useState<ProviderTelemetrySnapshot | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [playbackNeedsAction, setPlaybackNeedsAction] = useState(false);
  const playerRef = useRef<HTMLDivElement>(null);
  const playerFrameRef = useRef<HTMLDivElement>(null);
  const fullscreenTriggerRef = useRef<HTMLElement | null>(null);
  const browserFullscreenRef = useRef(false);
  const homeButtonRef = useRef<HTMLButtonElement>(null);
  const requestPlaybackRef = useRef<(() => void) | null>(null);
  const lastAdvanceRef = useRef("");

  const albumTracks = useMemo(
    () => config.tracks.filter((track) => track.section === "album" && isPlayableDjCarlosLink(track.link)).map(playableFromTrack),
    [config.tracks],
  );
  const topTen = useMemo(
    () => config.tracks.filter((track) => track.section === "top-ten" && isPlayableDjCarlosLink(track.link)).map(playableFromTrack),
    [config.tracks],
  );
  const videos = useMemo(
    () => config.tracks.filter((track) => track.section === "official-video" && isPlayableDjCarlosLink(track.link)).map(playableFromTrack),
    [config.tracks],
  );

  const primaryQueue = useMemo(() => {
    const playback = config.primaryPlayback;
    if (playback.mode === "top-ten") return topTen;
    if (playback.mode === "custom") {
      return playback.trackIds.map((id) => albumTracks.find((track) => track.id === id) ?? topTen.find((track) => track.id === id) ?? videos.find((track) => track.id === id)).filter((track): track is TvPlayable => Boolean(track));
    }
    if (playback.mode === "compilation") {
      const compilation = config.compilations.find((item) => item.id === playback.sourceId);
      if (compilation) return compilation.tracks.filter((track) => isPlayableDjCarlosLink(track.link)).map((track) => playableFromCompilation(compilation, track));
    }
    const album = config.albums.find((item) => item.id === playback.sourceId) ?? config.albums[0] ?? config.album;
    const tracks = albumTracks.filter((track) => config.tracks.find((source) => source.id === track.id)?.albumId === album.id);
    if (playback.mode === "album-selection" && playback.trackIds.length) {
      const selected = playback.trackIds.map((id) => tracks.find((track) => track.id === id)).filter((track): track is TvPlayable => Boolean(track));
      if (selected.length) return selected;
    }
    if (tracks.length) return tracks;
    return isPlayableDjCarlosLink(album.link) ? [playableFromAlbum(album)] : topTen;
  }, [albumTracks, config.album, config.albums, config.compilations, config.primaryPlayback, config.tracks, topTen, videos]);

  const firstPlayable = primaryQueue[0] ?? topTen[0] ?? albumTracks[0] ?? videos[0] ?? null;
  const [active, setActive] = useState<TvPlayable | null>(firstPlayable);
  const [queueSelection, setQueueSelection] = useState<TvPlayable[] | "videos">(
    primaryQueue.length ? primaryQueue : firstPlayable ? [firstPlayable] : [],
  );
  const queue = queueSelection === "videos" ? videos : queueSelection;

  const selectedAlbum = config.albums.find((album) => album.id === selectedAlbumId);
  const selectedCompilation = config.compilations.find((compilation) => compilation.id === selectedCompilationId);

  const cards = useMemo<TvCard[]>(() => {
    if (view === "inicio") return (primaryQueue.length ? primaryQueue : topTen).slice(0, 18).map((item) => ({ ...item, action: "play" }));
    if (view === "canciones") return albumTracks.map((item) => ({ ...item, action: "play" }));
    if (view === "top-ten") return topTen.map((item) => ({ ...item, action: "play" }));
    if (view === "videos") return videos.map((item) => ({ ...item, action: "play" }));
    if (view === "albumes") {
      if (selectedAlbum) {
        const tracks = albumTracks.filter((track) => config.tracks.find((source) => source.id === track.id)?.albumId === selectedAlbum.id);
        if (tracks.length) return tracks.map((item) => ({ ...item, action: "play" }));
        return isPlayableDjCarlosLink(selectedAlbum.link) ? [{ ...playableFromAlbum(selectedAlbum), action: "play" }] : [];
      }
      return config.albums.map((album) => ({ action: "album", id: album.id, title: album.title, subtitle: album.subtitle || album.mood, coverUrl: album.coverUrl }));
    }
    if (selectedCompilation) {
      return selectedCompilation.tracks.filter((track) => isPlayableDjCarlosLink(track.link)).map((track) => ({ ...playableFromCompilation(selectedCompilation, track), action: "play" }));
    }
    return config.compilations.filter((item) => item.enabled).map((item) => ({ action: "compilation", id: item.id, title: item.title, subtitle: item.description || "Lista especial", coverUrl: item.coverUrl }));
  }, [albumTracks, config.albums, config.compilations, config.tracks, primaryQueue, selectedAlbum, selectedCompilation, topTen, videos, view]);

  const playableCards = useMemo(
    () => cards.filter((card): card is TvCard & TvPlayable & { action: "play" } => card.action === "play"),
    [cards],
  );

  const sectionTitle = selectedAlbum?.title ?? selectedCompilation?.title ?? ({
    inicio: "Reproducción principal",
    albumes: "Álbumes principales",
    canciones: "Todas las canciones",
    "top-ten": "Top Ten",
    videos: "Videos oficiales",
    listas: "Listas y compilaciones",
  } as const)[view];

  const sectionDescription = selectedAlbum
    ? "Elige una canción del álbum."
    : selectedCompilation
      ? "Reproduce la lista completa sin escribir títulos."
      : view === "inicio"
        ? "Tu selección predeterminada, lista para reproducirse con el control remoto."
        : "Usa las flechas del control y presiona OK para elegir.";

  const focusFirstCard = useCallback(() => {
    window.setTimeout(() => {
      const firstCard = document.querySelector<HTMLElement>("[data-tv-card='true']");
      firstCard?.focus({ preventScroll: false });
    }, 40);
  }, []);

  const changeView = (nextView: TvView) => {
    setVisibleCount(PAGE_SIZE);
    setView(nextView);
    setSelectedAlbumId("");
    setSelectedCompilationId("");
    focusFirstCard();
  };

  const selectPlayable = (item: TvPlayable) => {
    playAfterVideoGreeting(() => {
      setQueueSelection(view === "videos" ? "videos" : playableCards.length ? playableCards : [item]);
      setActive(item);
      setStarted(true);
      setAutoPlay(true);
      setSnapshot(null);
      setPlayerVersion((version) => version + 1);
    });
    if (videoGreetingPlaying) {
      resumeVideoGreeting();
      requestPlaybackRef.current?.();
    }
  };

  const expandPlayer = (trigger: HTMLElement) => {
    const panel = playerRef.current;
    if (!panel || fullscreen) return;
    fullscreenTriggerRef.current = trigger;
    setFullscreen(true);
    window.requestAnimationFrame(() => playerFrameRef.current?.focus({ preventScroll: true }));
    if (!nativeApp && document.fullscreenEnabled && !document.fullscreenElement) {
      void panel.requestFullscreen?.().catch(() => undefined);
    }
  };

  const leaveExpandedPlayer = useCallback(() => {
    setFullscreen(false);
    const trigger = fullscreenTriggerRef.current;
    fullscreenTriggerRef.current = null;
    if (trigger) window.requestAnimationFrame(() => trigger.focus());
  }, []);

  const closeExpandedPlayer = useCallback(() => {
    if (document.fullscreenElement === playerRef.current) {
      void document.exitFullscreen().then(leaveExpandedPlayer, leaveExpandedPlayer);
      return;
    }
    leaveExpandedPlayer();
  }, [leaveExpandedPlayer]);

  const showPlayer = useCallback(() => {
    if (!fullscreen) playerFrameRef.current?.scrollIntoView({ behavior: "instant", block: "center" });
  }, [fullscreen]);

  useEffect(() => {
    if (!firstPlayable || !videoGreeting) return;
    if (tryAutomaticVideoGreeting(() => {
      setStarted(true);
      setAutoPlay(true);
      setSnapshot(null);
    })) showPlayer();
  }, [firstPlayable, showPlayer, tryAutomaticVideoGreeting, videoGreeting]);

  const chooseCard = (card: TvCard, trigger: HTMLElement) => {
    if (card.action === "play") {
      selectPlayable(card);
      if (card.kind === "video") {
        expandPlayer(trigger);
        return;
      }
      if (officialSite) showPlayer();
      else playerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      window.requestAnimationFrame(() => {
        playerFrameRef.current?.focus({ preventScroll: true });
      });
      return;
    }
    setVisibleCount(PAGE_SIZE);
    if (card.action === "album") {
      setSelectedAlbumId(card.id);
    } else {
      setSelectedCompilationId(card.id);
    }
    focusFirstCard();
  };

  const jump = useCallback((direction: -1 | 1) => {
    if (videoGreetingPlaying) {
      skipVideoGreeting();
      return;
    }
    if (!active || !queue.length) return;
    const currentIndex = queue.findIndex((item) => item.id === active.id);
    const nextIndex = currentIndex < 0
      ? (direction === 1 ? 0 : queue.length - 1)
      : (currentIndex + direction + queue.length) % queue.length;
    const next = queue[nextIndex];
    if (!next) return;
    playAfterVideoGreeting(() => {
      setActive(next);
      setStarted(true);
      setAutoPlay(true);
      setSnapshot(null);
      setPlayerVersion((version) => version + 1);
    });
  }, [active, playAfterVideoGreeting, queue, skipVideoGreeting, videoGreetingPlaying]);

  useEffect(() => {
    if (videoGreetingPlaying || !autoPlay || !continuous || snapshot?.playbackState !== "completed" || !active || queue.length < 2) return;
    const key = `${active.id}:${playerVersion}`;
    if (lastAdvanceRef.current === key) return;
    const timer = window.setTimeout(() => {
      lastAdvanceRef.current = key;
      jump(1);
    }, officialSite ? 0 : 650);
    return () => window.clearTimeout(timer);
  }, [active, autoPlay, continuous, jump, officialSite, playerVersion, queue.length, snapshot?.playbackState, videoGreetingPlaying]);

  useEffect(() => {
    const handleFullscreen = () => {
      if (document.fullscreenElement === playerRef.current) {
        browserFullscreenRef.current = true;
      } else if (!document.fullscreenElement && browserFullscreenRef.current) {
        browserFullscreenRef.current = false;
        leaveExpandedPlayer();
      }
    };
    document.addEventListener("fullscreenchange", handleFullscreen);
    return () => document.removeEventListener("fullscreenchange", handleFullscreen);
  }, [leaveExpandedPlayer]);

  useEffect(() => {
    if (!fullscreen) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = overflow; };
  }, [fullscreen]);

  const play = useCallback(() => {
    if (officialSite && active) showPlayer();
    if (videoGreetingPlaying) {
      resumeVideoGreeting();
      requestPlaybackRef.current?.();
      return;
    }
    if (!active) return;
    const showingGreeting = playAfterVideoGreeting(() => {
      setStarted(true);
      setAutoPlay(true);
      setSnapshot(null);
    });
    if (!showingGreeting) requestPlaybackRef.current?.();
    else if (!officialSite && !fullscreen) {
      playerFrameRef.current?.scrollIntoView({ block: "center" });
    }
  }, [active, fullscreen, officialSite, playAfterVideoGreeting, resumeVideoGreeting, showPlayer, videoGreetingPlaying]);

  const pause = useCallback(() => {
    pauseVideoGreeting();
    setAutoPlay(false);
    dispatchWorkspaceV2PlaybackCommand("pause", { channel: CHANNEL, source: "user-click" });
  }, [pauseVideoGreeting]);

  const handlePlayerTelemetry = useCallback((state: ProviderTelemetrySnapshot) => {
    setSnapshot(state);
    if (videoGreetingPlaying) onVideoGreetingTelemetry(state);
    else if (officialSite && state.playbackState === "playing") setAutoPlay(true);
  }, [officialSite, onVideoGreetingTelemetry, videoGreetingPlaying]);

  useEffect(() => {
    if (playbackNeedsAction && videoGreetingPlaying) waitForVideoGreetingPlay();
  }, [playbackNeedsAction, videoGreetingPlaying, waitForVideoGreetingPlay]);

  const displayedTrack = videoGreetingPlaying && videoGreeting
    ? { ...videoGreeting, subtitle: "YouTube" }
    : active;
  const playerVisible = started || videoGreetingPlaying;

  useEffect(() => {
    if (!nativeApp) return;
    const pauseWhenHidden = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    window.addEventListener("pagehide", pause);
    return () => {
      document.removeEventListener("visibilitychange", pauseWhenHidden);
      window.removeEventListener("pagehide", pause);
    };
  }, [nativeApp, pause]);

  const backToCollections = useCallback(() => {
    setVisibleCount(PAGE_SIZE);
    setSelectedAlbumId("");
    setSelectedCompilationId("");
    focusFirstCard();
  }, [focusFirstCard]);

  useEffect(() => {
    homeButtonRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    document.documentElement.dataset.tvVideoPlaying =
      (videoGreetingPlaying || active?.kind === "video") && snapshot?.playbackState === "playing" ? "true" : "false";
    return () => { delete document.documentElement.dataset.tvVideoPlaying; };
  }, [active?.kind, snapshot?.playbackState, videoGreetingPlaying]);

  useEffect(() => {
    const seek = (amount: number) => {
      if (!snapshot || snapshot.duration <= 0) return;
      const seconds = Math.min(snapshot.duration, Math.max(0, snapshot.currentTime + amount));
      dispatchWorkspaceV2PlaybackCommand("seek", {
        channel: CHANNEL,
        autoPlay: snapshot.playbackState === "playing",
        seconds,
        source: "user-click",
      });
    };

    const handleRemote = (key: string, activateButton: boolean) => {
      if (key === "Back" || key === "Escape") {
        if (document.fullscreenElement && document.fullscreenElement !== playerRef.current) {
          void document.exitFullscreen().catch(() => undefined);
        } else if (fullscreen) {
          closeExpandedPlayer();
        } else if (selectedAlbumId || selectedCompilationId) {
          backToCollections();
        } else if (view !== "inicio") {
          setVisibleCount(PAGE_SIZE);
          setView("inicio");
          homeButtonRef.current?.focus({ preventScroll: true });
          window.scrollTo({ top: 0 });
        } else {
          return false;
        }
        return true;
      }

      const current = document.activeElement;
      const onPlayer = playerVisible && (
        current === playerFrameRef.current ||
        current?.tagName === "IFRAME" && playerFrameRef.current?.contains(current)
      );
      if (key === "MediaPlayPause" || (key === "Enter" && onPlayer)) {
        if (snapshot?.playbackState === "playing") pause();
        else play();
        return true;
      }
      if (key === "MediaPlay") { play(); return true; }
      if (key === "MediaPause") { pause(); return true; }
      if (key === "MediaFastForward" || (onPlayer && key === "ArrowRight")) {
        seek(10);
        return true;
      }
      if (key === "MediaRewind" || (onPlayer && key === "ArrowLeft")) {
        seek(-10);
        return true;
      }
      if (key === "Enter" && activateButton && current instanceof HTMLElement) {
        if (!current.matches("button, a[href], summary")) return false;
        current.click();
        return true;
      }
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key)) return false;

      const scope = document.fullscreenElement ?? (fullscreen ? playerRef.current : null) ?? document;
      const candidates = Array.from(scope.querySelectorAll<HTMLElement>("[data-tv-focus='true']:not([disabled])"))
        .filter((candidate) => candidate.getClientRects().length > 0);
      const origin = current instanceof HTMLElement && candidates.includes(current)
        ? current : candidates[0];
      if (!origin) return false;
      const next = closestDirectionalTarget(origin, candidates, key) ?? origin;
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: "nearest", inline: "nearest" });
      return true;
    };

    const tvWindow = window as TvWindow;
    tvWindow.firstListenTvRemote = (key) => handleRemote(key, true);
    const handleKeydown = (event: KeyboardEvent) => {
      const key = REMOTE_KEY_CODES[event.keyCode] ?? event.key;
      if (handleRemote(key, false)) event.preventDefault();
    };
    window.addEventListener("keydown", handleKeydown);
    return () => {
      delete tvWindow.firstListenTvRemote;
      window.removeEventListener("keydown", handleKeydown);
    };
  }, [backToCollections, closeExpandedPlayer, fullscreen, pause, play, playerVisible, selectedAlbumId, selectedCompilationId, snapshot, view]);

  useEffect(() => {
    if (!nativeApp || new URLSearchParams(window.location.search).get("platform") !== "webos") return;
    // webOS maps the remote's Back button to browser history. Keep one entry
    // for in-app Back, while letting other pages use ordinary browser history.
    const entryUrl = window.location.href;
    const addBackEntry = () => window.history.pushState({ firstListenTvBack: true }, "");
    // Let Next.js install its history integration before adding the entry.
    const setup = window.setTimeout(() => {
      if (!window.history.state?.firstListenTvBack) addBackEntry();
    }, 0);
    const onPopState = () => {
      if (window.location.href !== entryUrl || window.history.state?.firstListenTvBack) return;
      if ((window as TvWindow).firstListenTvRemote?.("Back")) addBackEntry();
      else window.close();
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.clearTimeout(setup);
      window.removeEventListener("popstate", onPopState);
    };
  }, [nativeApp]);

  return (
    <main
      className={fireworksActive ? `${styles.tvRoot} ${newYearStyles.fireworksSurface}` : styles.tvRoot}
      data-tv-season={season}
      data-tv-snow={season === "navidad" && snow ? "true" : undefined}
      data-tv-fireworks={fireworksActive || undefined}
    >
      {fireworksActive && <DjCarlosNewYearFireworks tv />}
      {officialSite && season === "navidad" && snow && <DjCarlosSnowfall tv />}
      <header className={styles.topbar}>
        <div className={styles.brandLine}>
          <strong>DJ Carlos Jiménez</strong>
          <span>Smart TV</span>
        </div>
        {!nativeApp && (
          <div className={styles.topbarActions}>
              {nativePromptAvailable && !installed && (
                <button data-tv-focus="true" disabled={installing} onClick={() => void requestInstall()} type="button">
                  <Download size={20} /> {installing ? "Abriendo instalación…" : "Instalar DJ Carlos"}
                </button>
              )}
              {canSaveFavorite && (
                <button aria-controls="tv-favorite-help" aria-expanded={favoriteHelpOpen} data-tv-focus="true"
                  onClick={() => setFavoriteHelpOpen((open) => !open)} type="button">
                  <Bookmark size={20} aria-hidden="true" /> Cómo guardar en Favoritos
                </button>
              )}
              <Link data-tv-focus="true" href="/DJCarlosJimenez" prefetch={false}><ArrowLeft size={20} /> Página web</Link>
          </div>
        )}
      </header>

      {canSaveFavorite && favoriteHelpOpen && (
        <p className={styles.favoriteHelp} id="tv-favorite-help" role="status">
          En LG, abre el menú <b>⋯</b> del navegador y elige <b>Añadir a Favoritos</b>. Podrás abrir esta página desde Favoritos. La instalación en Inicio se hace desde LG Content Store cuando la app está disponible.
        </p>
      )}

      <nav aria-label="Secciones de la página TV" className={styles.nav}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              aria-pressed={view === item.id}
              className={view === item.id ? styles.navActive : undefined}
              data-tv-focus="true"
              key={item.id}
              onClick={() => changeView(item.id)}
              ref={item.id === "inicio" ? homeButtonRef : undefined}
              type="button"
            >
              <Icon size={23} /> {item.label}
            </button>
          );
        })}
      </nav>

      <section className={styles.hero} aria-labelledby="tv-artist-title">
        {season === "navidad" && (
          <div className={styles.holidayDecor} aria-hidden="true">
            <div className={styles.holidayLights}>
              {Array.from({ length: 18 }, (_, index) => (
                <span key={index} style={{ color: CHRISTMAS_LIGHTS[index % CHRISTMAS_LIGHTS.length] }} />
              ))}
            </div>
            {snow && !officialSite && <div className={styles.snow} />}
          </div>
        )}
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}><Sparkles size={18} aria-hidden="true" /> Página oficial</span>
          <h1 id="tv-artist-title">{officialSite ? djCarlosCommercialIdentity.artist : "DJ Carlos Jiménez"}</h1>
          <p>Álbumes, canciones y videos oficiales en tu televisor.</p>
          {season === "ano-nuevo" && <DjCarlosNewYearCountdown now={now} year={appearance.newYear} />}
          <button className={styles.heroPlay} data-tv-focus="true" disabled={!active} onClick={play} type="button">
            <Play fill="currentColor" size={20} aria-hidden="true" /> Reproducir selección
          </button>
        </div>
        <div className={styles.heroIdentity}>
          {config.identity.portraitUrl && (
            <div className={styles.artistPortrait}>
              <Image alt="" fill sizes="(max-width: 760px) 24vw, 160px" src={tvArtwork(config.identity.portraitUrl)} unoptimized />
            </div>
          )}
          <div className={styles.artistLogo}>
            <Image alt={officialSite ? djCarlosCommercialIdentity.composer : "DJ Carlos Jimenez Compositor"} fill priority sizes="(max-width: 760px) 62vw, 430px" src={djCarlosSeasonLogo(season, appearance, true) ?? tvArtwork(config.identity.logoUrl)} unoptimized />
            {officialSite && <DjCarlosLogoTrademark tv />}
          </div>
        </div>
      </section>

      <div className={styles.stage}>
        <div
          aria-label={fullscreen ? "Reproductor en pantalla completa" : "Reproductor Smart TV"}
          className={styles.playerPanel}
          data-tv-expanded={fullscreen ? "true" : undefined}
          role="region"
          ref={playerRef}
        >
          <div className={styles.nowPlaying}>
            <span>{playbackNeedsAction ? "LISTO PARA CONTINUAR" : snapshot?.playbackState === "paused" ? "EN PAUSA" : videoGreetingPlaying ? videoGreeting?.label : active?.kind === "video" ? "VIDEO SELECCIONADO" : started ? "AHORA SUENA" : "SELECCIÓN ACTUAL"}</span>
            <strong>{displayedTrack?.title ?? "Elige una canción"}</strong>
            <small>{displayedTrack?.subtitle ?? "DJ Carlos Jimenez"}</small>
          </div>
          <div
            aria-label="Reproductor. OK pausa o reanuda. Izquierda y derecha retroceden y avanzan."
            className={styles.playerFrame}
            data-tv-focus={playerVisible ? "true" : undefined}
            ref={playerFrameRef}
            tabIndex={playerVisible ? 0 : -1}
          >
            {displayedTrack && playerVisible ? (
              <ProviderPlayer
                artist="DJ Carlos Jimenez"
                autoPlay={videoGreetingPlaying ? !videoGreetingPaused : autoPlay}
                controlChannel={CHANNEL}
                coverUrl={displayedTrack.coverUrl}
                key={officialSite ? CHANNEL : `${active?.id}:${playerVersion}`}
                link={displayedTrack.link}
                locale="es"
                onTelemetry={handlePlayerTelemetry}
                onYouTubePlayActionNeeded={officialSite || nativeApp ? setPlaybackNeedsAction : undefined}
                onTrustedPlaybackRequestReady={(request) => { requestPlaybackRef.current = request; }}
                platform={detectDjCarlosPlatform(displayedTrack.link)}
                preserveAutoPlayOnProviderPause
                requireVisibleYouTubePlayback
                tolerateSlowYouTubeStartup
                songLoadedAt={config.updatedAt}
                title={displayedTrack.title}
                youtubePlaybackRevision={officialSite ? playerVersion : undefined}
              />
            ) : active ? (
              <button className={styles.poster} data-tv-focus="true" onClick={play} type="button">
                <Image alt="" fill sizes="(max-width: 1100px) 82vw, 620px" src={tvArtwork(active.coverUrl)} unoptimized />
                <span><Play fill="currentColor" size={36} /></span>
                <b>Reproducir selección</b>
              </button>
            ) : (
              <div className={styles.emptyPlayer}>No hay contenido disponible.</div>
            )}
          </div>
          {playbackNeedsAction && <p className={styles.playbackHelp} role="status">
            Presiona OK en Reproducir para continuar. También puedes usar ▶ dentro del video.
          </p>}
          <div className={styles.controls}>
            {fireworksActive && <DjCarlosFireworksControl tv />}
            {videoGreetingPlaying && (
              <button className={styles.primaryControl} data-tv-focus="true" onClick={() => {
                skipVideoGreeting();
                playerFrameRef.current?.focus({ preventScroll: true });
              }} type="button">Omitir saludo</button>
            )}
            <button aria-label="Anterior" data-tv-focus="true" onClick={() => jump(-1)} type="button"><SkipBack fill="currentColor" size={24} /></button>
            <button className={styles.primaryControl} data-tv-focus="true" onClick={play} type="button"><Play fill="currentColor" size={25} /> {videoGreetingPlaying && (videoGreetingNeedsPlay || videoGreetingPaused) ? "Reproducir saludo" : "Reproducir"}</button>
            <button data-tv-focus="true" onClick={pause} type="button"><Pause fill="currentColor" size={23} /> Pausa</button>
            <button aria-label="Siguiente" data-tv-focus="true" onClick={() => jump(1)} type="button"><SkipForward fill="currentColor" size={24} /></button>
            <button className={continuous ? styles.controlActive : undefined} data-tv-focus="true" onClick={() => setContinuous((value) => !value)} type="button"><RotateCw size={22} /> Continua {continuous ? "Sí" : "No"}</button>
            <button
              data-tv-focus="true"
              onClick={(event) => fullscreen ? closeExpandedPlayer() : expandPlayer(event.currentTarget)}
              type="button"
            >
              {fullscreen ? <Minimize2 size={22} /> : <Maximize2 size={22} />}
              {fullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
            </button>
          </div>
        </div>

        <section className={styles.catalog}>
          <header>
            <div>
              <span>{view === "videos" ? "CINE EN CASA" : "CATÁLOGO OFICIAL"}</span>
              <h2>{sectionTitle}</h2>
              <p>{sectionDescription}</p>
            </div>
            {officialSite && view === "videos" && (
              <button data-tv-focus="true" aria-disabled={refreshing} type="button" onClick={() => {
                if (!refreshing) startRefresh(() => router.refresh());
              }}>
                <RotateCw size={20} /> {refreshing ? "Actualizando videos…" : "Actualizar videos"}
              </button>
            )}
            {(selectedAlbum || selectedCompilation) && (
              <button data-tv-focus="true" onClick={backToCollections} type="button"><ArrowLeft size={20} /> Volver</button>
            )}
          </header>

          {cards.length ? (
            <div className={styles.cardGrid}>
              {cards.slice(0, visibleCount).map((card) => (
                <button
                  className={`${styles.card} ${active?.id === card.id ? styles.cardPlaying : ""}`}
                  data-tv-card="true"
                  data-tv-focus="true"
                  key={`${card.action}-${card.id}`}
                  onClick={(event) => chooseCard(card, event.currentTarget)}
                  type="button"
                >
                  <span className={styles.cardImage}>
                    <Image alt="" fill sizes="(max-width: 1100px) 32vw, 260px" src={tvArtwork(card.coverUrl || config.identity.logoUrl)} unoptimized />
                    <i>{card.action === "play" && card.kind === "video" ? <Film size={22} /> : card.action === "play" ? <Play fill="currentColor" size={22} /> : <Disc3 size={22} />}</i>
                  </span>
                  <span className={styles.cardCopy}>
                    <small>{card.action === "album" ? "ÁLBUM" : card.action === "compilation" ? "LISTA" : card.kind === "video" ? "VIDEO" : "CANCIÓN"}</small>
                    <strong>{card.title}</strong>
                    <em>{card.subtitle}</em>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className={styles.emptyCatalog}>Esta sección estará disponible cuando tenga contenido asignado.</div>
          )}
          {visibleCount < cards.length && <button
            className={styles.moreCards}
            data-tv-focus="true"
            onClick={() => {
              setVisibleCount((count) => count + PAGE_SIZE);
              window.requestAnimationFrame(() => {
                document.querySelectorAll<HTMLElement>("[data-tv-card='true']")[visibleCount]?.focus();
              });
            }}
            type="button"
          >Ver más ({cards.length - visibleCount})</button>}
        </section>
      </div>

      {!officialSite && !nativeApp && !installed && !nativePromptAvailable && (
        <details className={styles.installHelp}>
          <summary data-tv-focus="true">Guardar acceso a Smart TV</summary>
          <p>Guarda esta página en los favoritos del navegador del televisor. Si el navegador ofrece instalarla, aparecerá el botón Instalar DJ Carlos.</p>
        </details>
      )}

      <footer className={styles.footer}>
        <span><b>Flechas</b> mover</span>
        <span><b>OK</b> seleccionar</span>
        <span><b>Play/Pausa</b> controlar música</span>
        <span>{config.albums.length} álbumes · {albumTracks.length} canciones · {videos.length} videos</span>
        {nativeApp && (
          <>
            <Link data-tv-focus="true" href="/privacy">Privacidad</Link>
            <Link data-tv-focus="true" href="/terms">Términos</Link>
          </>
        )}
        {officialSite && <DjCarlosRightsNotice />}
      </footer>
    </main>
  );
}

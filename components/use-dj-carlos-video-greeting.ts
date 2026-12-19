"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProviderTelemetrySnapshot } from "@/components/provider-player";
import { DJ_CARLOS_GREETING_SESSION_KEY } from "@/components/use-dj-carlos-greeting";

export const DJ_CARLOS_CHRISTMAS_VIDEO = {
  artist: "DJ Carlos Jimenez",
  coverUrl: "https://i.ytimg.com/vi/dsYGH3dgoTE/mqdefault.jpg",
  link: "https://www.youtube.com/watch?v=dsYGH3dgoTE",
  platform: "YouTube",
  title: "¡Feliz Navidad y Próspero Año Nuevo!",
} as const;

const START_TIMEOUT_MS = 8000;
const PLAYBACK_TIMEOUT_MS = 45000;

type PendingGreeting = {
  playMusic: () => void;
  started: boolean;
  awaitingStart: boolean;
  paused: boolean;
  needsPlay: boolean;
  timer?: number;
};

let finishedInThisPage = false;

function hasFinishedGreeting() {
  try {
    return finishedInThisPage || window.sessionStorage.getItem(DJ_CARLOS_GREETING_SESSION_KEY) === "1";
  } catch {
    return finishedInThisPage;
  }
}

function rememberGreeting() {
  finishedInThisPage = true;
  try {
    window.sessionStorage.setItem(DJ_CARLOS_GREETING_SESSION_KEY, "1");
  } catch {
    // Fall back to the in-memory flag when storage is unavailable.
  }
}

export function useDjCarlosVideoGreeting(enabled: boolean, startTimeoutMs = START_TIMEOUT_MS) {
  const [musicRequested, setMusicRequested] = useState(false);
  const [videoGreetingPlaying, setVideoGreetingPlaying] = useState(false);
  const [videoGreetingPaused, setVideoGreetingPaused] = useState(false);
  const [videoGreetingNeedsPlay, setVideoGreetingNeedsPlay] = useState(false);
  const triedAutomatic = useRef(false);
  const pending = useRef<PendingGreeting | null>(null);

  const finish = useCallback((playMusic: boolean) => {
    const greeting = pending.current;
    if (!greeting) return;
    pending.current = null;
    window.clearTimeout(greeting.timer);
    setVideoGreetingPlaying(false);
    setVideoGreetingPaused(false);
    setVideoGreetingNeedsPlay(false);
    rememberGreeting();
    setMusicRequested(true);
    if (playMusic) greeting.playMusic();
  }, []);

  const skipVideoGreeting = useCallback(() => finish(true), [finish]);
  const cancelVideoGreeting = useCallback(() => finish(false), [finish]);

  const pauseVideoGreeting = useCallback(() => {
    const greeting = pending.current;
    if (!greeting || greeting.paused) return;
    window.clearTimeout(greeting.timer);
    greeting.timer = undefined;
    greeting.paused = true;
    greeting.needsPlay = false;
    setVideoGreetingNeedsPlay(false);
    setVideoGreetingPaused(true);
  }, []);

  const waitForVideoGreetingPlay = useCallback(() => {
    const greeting = pending.current;
    if (!greeting || greeting.paused) return;
    window.clearTimeout(greeting.timer);
    greeting.timer = undefined;
    greeting.needsPlay = true;
    setVideoGreetingNeedsPlay(true);
  }, []);

  const resumeVideoGreeting = useCallback(() => {
    const greeting = pending.current;
    if (!greeting || (!greeting.paused && !greeting.needsPlay)) return;
    greeting.paused = false;
    greeting.needsPlay = false;
    greeting.awaitingStart = true;
    greeting.timer = window.setTimeout(waitForVideoGreetingPlay, startTimeoutMs);
    setVideoGreetingPaused(false);
    setVideoGreetingNeedsPlay(false);
  }, [startTimeoutMs, waitForVideoGreetingPlay]);

  useEffect(() => {
    if (!enabled) skipVideoGreeting();
    else if (hasFinishedGreeting()) setMusicRequested(true);
  }, [enabled, skipVideoGreeting]);

  useEffect(() => () => {
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = null;
  }, []);

  const playAfterVideoGreeting = useCallback((playMusic: () => void) => {
    if (pending.current) {
      pending.current.playMusic = playMusic;
      return true;
    }
    if (!enabled || hasFinishedGreeting()) {
      setMusicRequested(true);
      playMusic();
      return false;
    }

    pending.current = {
      playMusic,
      started: false,
      awaitingStart: true,
      paused: false,
      needsPlay: false,
      timer: window.setTimeout(waitForVideoGreetingPlay, startTimeoutMs),
    };
    setVideoGreetingPlaying(true);
    return true;
  }, [enabled, startTimeoutMs, waitForVideoGreetingPlay]);

  const tryAutomaticVideoGreeting = useCallback((playMusic: () => void) => {
    if (!enabled || triedAutomatic.current || pending.current || hasFinishedGreeting()) return false;
    triedAutomatic.current = true;
    return playAfterVideoGreeting(playMusic);
  }, [enabled, playAfterVideoGreeting]);

  const onVideoGreetingTelemetry = useCallback(({ playbackState }: ProviderTelemetrySnapshot) => {
    const greeting = pending.current;
    if (!greeting) return;
    if (playbackState === "playing") {
      if (greeting.awaitingStart || greeting.paused || greeting.needsPlay) {
        rememberGreeting();
        greeting.started = true;
        greeting.awaitingStart = false;
        greeting.paused = false;
        greeting.needsPlay = false;
        window.clearTimeout(greeting.timer);
        greeting.timer = window.setTimeout(skipVideoGreeting, PLAYBACK_TIMEOUT_MS);
        setVideoGreetingPaused(false);
        setVideoGreetingNeedsPlay(false);
      }
    } else if (playbackState === "paused" && greeting.started) {
      pauseVideoGreeting();
    } else if (!greeting.paused && (playbackState === "completed" || playbackState === "error")) {
      skipVideoGreeting();
    }
  }, [pauseVideoGreeting, skipVideoGreeting]);

  return {
    awaitingVideoGreeting: enabled && !musicRequested,
    cancelVideoGreeting,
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
  };
}

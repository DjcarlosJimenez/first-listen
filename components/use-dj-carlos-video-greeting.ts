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

const START_TIMEOUT_MS = 6000;
const PLAYBACK_TIMEOUT_MS = 45000;

type PendingGreeting = {
  playMusic: () => void;
  started: boolean;
  paused: boolean;
  timer?: number;
};

let attemptedInThisPage = false;

function hasAttemptedGreeting() {
  try {
    return attemptedInThisPage || window.sessionStorage.getItem(DJ_CARLOS_GREETING_SESSION_KEY) === "1";
  } catch {
    return attemptedInThisPage;
  }
}

export function useDjCarlosVideoGreeting(enabled: boolean, startTimeoutMs = START_TIMEOUT_MS) {
  const [musicRequested, setMusicRequested] = useState(false);
  const [videoGreetingPlaying, setVideoGreetingPlaying] = useState(false);
  const [videoGreetingPaused, setVideoGreetingPaused] = useState(false);
  const pending = useRef<PendingGreeting | null>(null);

  const finish = useCallback((playMusic: boolean) => {
    const greeting = pending.current;
    if (!greeting) return;
    pending.current = null;
    window.clearTimeout(greeting.timer);
    setVideoGreetingPlaying(false);
    setVideoGreetingPaused(false);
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
    setVideoGreetingPaused(true);
  }, []);

  const waitForVideoGreetingPlay = useCallback(() => {
    const greeting = pending.current;
    if (!greeting) return;
    window.clearTimeout(greeting.timer);
    greeting.timer = undefined;
  }, []);

  const resumeVideoGreeting = useCallback(() => {
    const greeting = pending.current;
    if (!greeting || !greeting.paused) return;
    greeting.paused = false;
    greeting.timer = window.setTimeout(
      skipVideoGreeting,
      greeting.started ? PLAYBACK_TIMEOUT_MS : startTimeoutMs,
    );
    setVideoGreetingPaused(false);
  }, [skipVideoGreeting, startTimeoutMs]);

  useEffect(() => {
    if (!enabled) skipVideoGreeting();
    else if (hasAttemptedGreeting()) setMusicRequested(true);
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
    if (!enabled || hasAttemptedGreeting()) {
      setMusicRequested(true);
      playMusic();
      return false;
    }

    attemptedInThisPage = true;
    try {
      window.sessionStorage.setItem(DJ_CARLOS_GREETING_SESSION_KEY, "1");
    } catch {
      // Keep the session flag in memory if storage is unavailable.
    }
    pending.current = {
      playMusic,
      started: false,
      paused: false,
      timer: window.setTimeout(skipVideoGreeting, startTimeoutMs),
    };
    setVideoGreetingPlaying(true);
    return true;
  }, [enabled, skipVideoGreeting, startTimeoutMs]);

  const onVideoGreetingTelemetry = useCallback(({ playbackState }: ProviderTelemetrySnapshot) => {
    const greeting = pending.current;
    if (!greeting) return;
    if (playbackState === "playing") {
      if (!greeting.started || greeting.timer === undefined) {
        greeting.started = true;
        if (!greeting.paused) {
          window.clearTimeout(greeting.timer);
          greeting.timer = window.setTimeout(skipVideoGreeting, PLAYBACK_TIMEOUT_MS);
        }
      }
      resumeVideoGreeting();
    } else if (playbackState === "paused" && greeting.started) {
      pauseVideoGreeting();
    } else if (!greeting.paused && (playbackState === "completed" || playbackState === "error")) {
      skipVideoGreeting();
    }
  }, [pauseVideoGreeting, resumeVideoGreeting, skipVideoGreeting]);

  return {
    awaitingVideoGreeting: enabled && !musicRequested,
    cancelVideoGreeting,
    onVideoGreetingTelemetry,
    pauseVideoGreeting,
    playAfterVideoGreeting,
    resumeVideoGreeting,
    skipVideoGreeting,
    videoGreetingPaused,
    videoGreetingPlaying,
    waitForVideoGreetingPlay,
  };
}

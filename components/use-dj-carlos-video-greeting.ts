"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ProviderTelemetrySnapshot } from "@/components/provider-player";
import { DJ_CARLOS_GREETING_SESSION_KEY } from "@/components/use-dj-carlos-greeting";

const START_TIMEOUT_MS = 8000;
const STALL_TIMEOUT_MS = 45000;

type PendingGreeting = {
  playMusic: () => void;
  sessionKey: string;
  position: number | null;
  started: boolean;
  awaitingStart: boolean;
  paused: boolean;
  needsPlay: boolean;
  timer?: number;
};

const finishedInThisPage = new Set<string>();

function hasFinishedGreeting(sessionKey: string) {
  try {
    return finishedInThisPage.has(sessionKey) || window.sessionStorage.getItem(sessionKey) === "1";
  } catch {
    return finishedInThisPage.has(sessionKey);
  }
}

function rememberGreeting(sessionKey: string) {
  finishedInThisPage.add(sessionKey);
  try {
    window.sessionStorage.setItem(sessionKey, "1");
  } catch {
    // Fall back to the in-memory flag when storage is unavailable.
  }
}

export function useDjCarlosVideoGreeting(videoId?: string, startTimeoutMs = START_TIMEOUT_MS) {
  const sessionKey = videoId === "dsYGH3dgoTE"
    ? DJ_CARLOS_GREETING_SESSION_KEY
    : videoId ? `dj-carlos:video-intro:${videoId}:played` : null;
  const [musicRequested, setMusicRequested] = useState(false);
  const [videoGreetingPlaying, setVideoGreetingPlaying] = useState(false);
  const [videoGreetingPaused, setVideoGreetingPaused] = useState(false);
  const [videoGreetingNeedsPlay, setVideoGreetingNeedsPlay] = useState(false);
  const triedAutomatic = useRef<string | null>(null);
  const pending = useRef<PendingGreeting | null>(null);

  const finish = useCallback((playMusic: boolean) => {
    const greeting = pending.current;
    if (!greeting) return;
    pending.current = null;
    window.clearTimeout(greeting.timer);
    setVideoGreetingPlaying(false);
    setVideoGreetingPaused(false);
    setVideoGreetingNeedsPlay(false);
    rememberGreeting(greeting.sessionKey);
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
    if (!greeting || greeting.paused || (greeting.started && !greeting.awaitingStart)) return;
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
    if (pending.current && pending.current.sessionKey !== sessionKey) skipVideoGreeting();
    setMusicRequested(sessionKey !== null && hasFinishedGreeting(sessionKey));
  }, [sessionKey, skipVideoGreeting]);

  useEffect(() => () => {
    if (pending.current) window.clearTimeout(pending.current.timer);
    pending.current = null;
  }, []);

  const playAfterVideoGreeting = useCallback((playMusic: () => void) => {
    if (pending.current) {
      pending.current.playMusic = playMusic;
      return true;
    }
    if (!sessionKey || hasFinishedGreeting(sessionKey)) {
      setMusicRequested(true);
      playMusic();
      return false;
    }

    pending.current = {
      playMusic,
      sessionKey,
      position: null,
      started: false,
      awaitingStart: true,
      paused: false,
      needsPlay: false,
      timer: window.setTimeout(waitForVideoGreetingPlay, startTimeoutMs),
    };
    setVideoGreetingPlaying(true);
    return true;
  }, [sessionKey, startTimeoutMs, waitForVideoGreetingPlay]);

  const tryAutomaticVideoGreeting = useCallback((playMusic: () => void) => {
    if (!sessionKey || triedAutomatic.current === sessionKey || pending.current || hasFinishedGreeting(sessionKey)) return false;
    triedAutomatic.current = sessionKey;
    return playAfterVideoGreeting(playMusic);
  }, [playAfterVideoGreeting, sessionKey]);

  const onVideoGreetingTelemetry = useCallback(({ currentTime, playbackState }: ProviderTelemetrySnapshot) => {
    const greeting = pending.current;
    if (!greeting) return;
    if (playbackState === "playing") {
      const progressed = Number.isFinite(currentTime) &&
        (greeting.position === null || Math.abs(currentTime - greeting.position) >= 0.25);
      const starting = greeting.awaitingStart || greeting.needsPlay || (greeting.paused && progressed);
      if (starting) {
        rememberGreeting(greeting.sessionKey);
        greeting.started = true;
        greeting.awaitingStart = false;
        greeting.paused = false;
        greeting.needsPlay = false;
        setVideoGreetingPaused(false);
        setVideoGreetingNeedsPlay(false);
      }
      if (!greeting.paused && (starting || progressed || greeting.timer === undefined)) {
        greeting.position = currentTime;
        window.clearTimeout(greeting.timer);
        greeting.timer = window.setTimeout(skipVideoGreeting, STALL_TIMEOUT_MS);
      }
    } else if (playbackState === "paused" && greeting.started && !greeting.awaitingStart) {
      pauseVideoGreeting();
    } else if (!greeting.paused && (playbackState === "completed" || playbackState === "error")) {
      skipVideoGreeting();
    }
  }, [pauseVideoGreeting, skipVideoGreeting]);

  return {
    awaitingVideoGreeting: sessionKey !== null && !musicRequested,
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

"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ACTIVE_PLAYBACK_EVENT } from "@/lib/workspace-v2/playback-command";

const JINGLE_URL = "/artist/dj-carlos-jimenez/navidad/feliz-navidad-jingle.mp3";
export const DJ_CARLOS_GREETING_SESSION_KEY = "dj-carlos:feliz-navidad-jingle:played";
const GREETING_PLAYER_ID = "dj-carlos-christmas-greeting";
const START_GREETING_TIMEOUT_MS = 6_000;
const MAX_GREETING_MS = 29_000;

type PendingGreeting = {
  audio: HTMLAudioElement;
  startMusic: () => void;
  timer: number;
};

export const DjCarlosGreetingEnabled = createContext(false);

function wasPlayedInSession() {
  try {
    return window.sessionStorage.getItem(DJ_CARLOS_GREETING_SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function releaseGreeting(greeting: PendingGreeting) {
  window.clearTimeout(greeting.timer);
  greeting.audio.onended = null;
  greeting.audio.onerror = null;
  greeting.audio.onplaying = null;
  greeting.audio.pause();
}

export function useDjCarlosGreeting(useAudioGreeting: boolean) {
  const seasonEnabled = useContext(DjCarlosGreetingEnabled);
  const enabled = useAudioGreeting && seasonEnabled;
  const [musicRequested, setMusicRequested] = useState(false);
  const [greetingPlaying, setGreetingPlaying] = useState(false);
  const enabledOnEntry = useRef(enabled);
  const attemptedAutoplay = useRef(false);
  const heardHere = useRef(false);
  const pending = useRef<PendingGreeting | null>(null);

  const markMusicRequested = useCallback(() => setMusicRequested(true), []);

  const rememberGreeting = useCallback(() => {
    heardHere.current = true;
    try {
      window.sessionStorage.setItem(DJ_CARLOS_GREETING_SESSION_KEY, "1");
    } catch {
      // The in-memory flag also works when the browser blocks session storage.
    }
  }, []);

  const cancelGreeting = useCallback(() => {
    const greeting = pending.current;
    if (!greeting) return;
    pending.current = null;
    releaseGreeting(greeting);
    setGreetingPlaying(false);
    return greeting.startMusic;
  }, []);

  const skipGreeting = useCallback(() => {
    const startMusic = cancelGreeting();
    if (!startMusic) return;
    rememberGreeting();
    markMusicRequested();
    startMusic();
  }, [cancelGreeting, markMusicRequested, rememberGreeting]);

  useEffect(() => {
    if (!enabled) {
      skipGreeting();
    } else if (wasPlayedInSession()) {
      markMusicRequested();
    }
  }, [enabled, markMusicRequested, skipGreeting]);

  useEffect(() => () => {
    if (!pending.current) return;
    releaseGreeting(pending.current);
    pending.current = null;
  }, []);

  const startGreeting = useCallback((startMusic: () => void, automatic: boolean) => {
    const audio = new Audio(JINGLE_URL);
    const greeting = {
      audio,
      startMusic,
      timer: window.setTimeout(skipGreeting, START_GREETING_TIMEOUT_MS),
    };
    pending.current = greeting;
    audio.onplaying = () => {
      rememberGreeting();
      window.clearTimeout(greeting.timer);
      greeting.timer = window.setTimeout(skipGreeting, MAX_GREETING_MS);
      window.dispatchEvent(new CustomEvent(ACTIVE_PLAYBACK_EVENT, {
        detail: { playerId: GREETING_PLAYER_ID },
      }));
    };
    audio.onended = skipGreeting;
    audio.onerror = skipGreeting;
    setGreetingPlaying(true);

    // Keep the user-triggered call synchronous for browsers that require a tap.
    void audio.play().catch((error: unknown) => {
      if (pending.current !== greeting) return;
      if (automatic && error instanceof DOMException && error.name === "NotAllowedError") {
        cancelGreeting();
      } else {
        skipGreeting();
      }
    });
  }, [cancelGreeting, rememberGreeting, skipGreeting]);

  const tryAutomaticGreeting = useCallback((startMusic: () => void) => {
    if (!enabled || !enabledOnEntry.current || attemptedAutoplay.current ||
        pending.current || musicRequested || heardHere.current || wasPlayedInSession()) return;
    attemptedAutoplay.current = true;
    startGreeting(startMusic, true);
  }, [enabled, musicRequested, startGreeting]);

  function playAfterGreeting(startMusic: () => void) {
    if (pending.current) {
      pending.current.startMusic = startMusic;
      return;
    }
    if (!enabled || musicRequested || heardHere.current || wasPlayedInSession()) {
      markMusicRequested();
      startMusic();
      return;
    }
    startGreeting(startMusic, false);
  }

  return {
    cancelGreeting,
    greetingPlaying,
    markMusicRequested,
    playAfterGreeting,
    skipGreeting,
    tryAutomaticGreeting,
    waitingForFirstMusic: enabled && !musicRequested,
  };
}

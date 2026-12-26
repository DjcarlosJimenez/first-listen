"use client";

import { createContext, useEffect, useState, useSyncExternalStore } from "react";
import { defaultDjCarlosSeasonAppearance, djCarlosNewYearRemaining, type DjCarlosSeason, type DjCarlosSeasonAppearance } from "@/lib/dj-carlos-seasonal";
import styles from "./dj-carlos-new-year.module.css";

export const DjCarlosSeasonContext = createContext<{ theme: DjCarlosSeason; now: number | null; appearance: DjCarlosSeasonAppearance }>({
  theme: "original", now: null, appearance: defaultDjCarlosSeasonAppearance,
});

const motionQuery = "(prefers-reduced-motion: reduce)";
const motionKey = "dj-carlos:fireworks-motion";
type FireworksMotion = "animated" | "still" | "system";
let motionFallback: FireworksMotion = "system";

function deviceMotionQuery() {
  return typeof window.matchMedia === "function" ? window.matchMedia(motionQuery) : null;
}

function readMotion(): FireworksMotion {
  let preference: string | null = motionFallback;
  try {
    preference = window.localStorage.getItem(motionKey) ?? motionFallback;
  } catch {
    // Some TV browsers restrict storage. The current page can still change the effect.
  }
  if (preference === "animated" || preference === "still") return preference;
  return deviceMotionQuery()?.matches ? "still" : "animated";
}

function subscribeToMotion(listener: () => void) {
  const query = deviceMotionQuery();
  window.addEventListener(motionKey, listener);
  window.addEventListener("storage", listener);
  if (typeof query?.addEventListener === "function") query.addEventListener("change", listener);
  else query?.addListener?.(listener);
  return () => {
    window.removeEventListener(motionKey, listener);
    window.removeEventListener("storage", listener);
    if (typeof query?.removeEventListener === "function") query.removeEventListener("change", listener);
    else query?.removeListener?.(listener);
  };
}

function useFireworksMotion() {
  return useSyncExternalStore(subscribeToMotion, readMotion, () => "system" as const);
}

export function DjCarlosFireworksControl({ tv = false }: { tv?: boolean }) {
  const motion = useFireworksMotion();
  const toggle = () => {
    const next = motion === "still" ? "animated" : "still";
    motionFallback = next;
    try {
      window.localStorage.setItem(motionKey, next);
    } catch {
      // Keep the choice until the page is closed if storage is unavailable.
    }
    window.dispatchEvent(new Event(motionKey));
  };
  return (
    <button className={styles.motionControl} data-dj-fireworks-control data-tv-focus={tv ? "true" : undefined} onClick={toggle} type="button">
      {motion === "still" ? "Animar fuegos" : "Pausar fuegos"}
    </button>
  );
}

export function DjCarlosNewYearCountdown({ now = null, year, fireworks = false }: { now?: number | null; year: number; fireworks?: boolean }) {
  const [reading, setReading] = useState(now);
  useEffect(() => {
    let timer: number | undefined;
    const update = () => {
      const time = Date.now();
      setReading(time);
      if (djCarlosNewYearRemaining(time, year).total > 0) {
        timer = window.setTimeout(update, 1000 - (time % 1000));
      }
    };
    const refresh = () => {
      window.clearTimeout(timer);
      update();
    };
    update();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [year]);

  const remaining = reading === null ? null : djCarlosNewYearRemaining(reading, year);
  if (remaining?.total === 0) {
    return (
      <div className={styles.celebration}>
        <strong data-dj-new-year-finished lang="es" role="status">¡Feliz Año Nuevo {year}!</strong>
        {fireworks && <DjCarlosFireworksControl />}
      </div>
    );
  }
  const units = [
    [remaining?.days, "Días"], [remaining?.hours, "Horas"],
    [remaining?.minutes, "Minutos"], [remaining?.seconds, "Segundos"],
  ] as const;
  return (
    <div className={styles.countdown} data-dj-new-year-countdown lang="es">
      <div className={styles.caption}>
        <div>
          <strong>Cuenta regresiva al {year}</strong>
          <span>Medianoche · hora de Chicago</span>
        </div>
        {fireworks && <DjCarlosFireworksControl />}
      </div>
      <div aria-live="off" aria-label={`Tiempo restante para el año ${year}`} className={styles.units} role="timer">
        {units.map(([value, label]) => (
          <span className={styles.unit} key={label}>
            <b>{value === undefined ? "—" : String(value).padStart(2, "0")}</b>
            <span>{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

const fireworks = [
  { color: "#ffcd7b", width: 184, delay: "-1.2s" },
  { color: "#82e6ff", width: 196, delay: "-4.8s" },
  { color: "#c3a0ff", width: 144, delay: "-3s" },
  { color: "#ffd899", width: 144, delay: "-6.6s" },
] as const;

export function DjCarlosNewYearFireworks({ tv = false }: { tv?: boolean }) {
  const motion = useFireworksMotion();
  return (
    <div aria-hidden="true" className={styles.fireworks} data-dj-new-year-fireworks={tv ? "tv" : "page"} data-dj-fireworks-motion={motion}>
      {(tv ? fireworks.slice(0, 2) : fireworks).map(({ width, color, delay }) => (
        <div className={styles.firework} key={color} style={{ color }}>
          <div className={styles.rocket} style={{ animationDelay: delay }} />
          <div className={styles.burst} style={{ width, height: width, animationDelay: delay }}>
            {Array.from({ length: tv ? 8 : 12 }, (_, ray) => (
              <span className={styles.ray} key={ray} style={{ transform: `rotate(${ray * (tv ? 45 : 30)}deg)` }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

"use client";

import { createContext, useEffect, useState } from "react";
import { defaultDjCarlosSeasonAppearance, djCarlosNewYearRemaining, type DjCarlosSeason, type DjCarlosSeasonAppearance } from "@/lib/dj-carlos-seasonal";
import styles from "./dj-carlos-new-year.module.css";

export const DjCarlosSeasonContext = createContext<{ theme: DjCarlosSeason; now: number | null; appearance: DjCarlosSeasonAppearance }>({
  theme: "original", now: null, appearance: defaultDjCarlosSeasonAppearance,
});

export function DjCarlosNewYearCountdown({ now = null, year }: { now?: number | null; year: number }) {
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
    return <p className={styles.celebration} data-dj-new-year-finished lang="es" role="status">¡Feliz Año Nuevo {year}!</p>;
  }
  const units = [
    [remaining?.days, "Días"], [remaining?.hours, "Horas"],
    [remaining?.minutes, "Minutos"], [remaining?.seconds, "Segundos"],
  ] as const;
  return (
    <div className={styles.countdown} data-dj-new-year-countdown lang="es">
      <div className={styles.caption}>
        <strong>Cuenta regresiva al {year}</strong>
        <span>Medianoche · hora de Chicago</span>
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

export function DjCarlosNewYearFireworks({ tv = false }: { tv?: boolean }) {
  return (
    <div aria-hidden="true" className={styles.fireworks} data-dj-new-year-fireworks>
      {Array.from({ length: tv ? 2 : 3 }, (_, burst) => (
        <div className={styles.burst} key={burst}>
          {Array.from({ length: 12 }, (_, ray) => (
            <span className={styles.ray} key={ray} style={{ transform: `rotate(${ray * 30}deg)` }} />
          ))}
        </div>
      ))}
    </div>
  );
}

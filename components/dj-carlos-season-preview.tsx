"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import {
  djCarlosLocalDay,
  djCarlosSeasons,
  seasonIsScheduledFor,
  type DjCarlosSeason,
  type DjCarlosSeasonAppearance,
} from "@/lib/dj-carlos-seasonal";
import { DjCarlosSeasonSurface } from "./dj-carlos-season-surface";
import styles from "./dj-carlos-season-preview.module.css";

export function DjCarlosSeasonPreview({
  initialSeason,
  appearance,
  now,
  children,
}: {
  initialSeason: DjCarlosSeason;
  appearance: DjCarlosSeasonAppearance;
  now: number;
  children: ReactNode;
}) {
  const [season, setSeason] = useState(initialSeason);
  const [snow, setSnow] = useState(true);
  const [greeting, setGreeting] = useState(true);
  const [scheduled, setScheduled] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [day, setDay] = useState("");
  const testSchedule = scheduled && season !== "original";

  useEffect(() => {
    if (!testSchedule) return;
    const updateDay = () => setDay(djCarlosLocalDay());
    const timer = window.setInterval(updateDay, 60_000);
    window.addEventListener("focus", updateDay);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", updateDay);
    };
  }, [testSchedule]);

  const invalidDates = Boolean(start && end && start > end);
  const inSeason = !testSchedule || (!invalidDates && seasonIsScheduledFor(day, start, end));
  const active = inSeason ? season : "original";
  return (
    <DjCarlosSeasonSurface theme={active} appearance={{ ...appearance, snow, greeting }} now={now} toolbar={
      <aside className={styles.toolbar} aria-label="Controles de la vista previa de temporada">
        <details className={styles.settings}>
          <summary>
            <CalendarDays aria-hidden="true" size={17} />
            <span>Vista previa de temporada</span>
            <span className={styles.current} role="status">
              {active === "aniversario" ? "Evento especial" : djCarlosSeasons[active]}
            </span>
            <ChevronDown aria-hidden="true" className={styles.chevron} size={16} />
          </summary>
          <div className={styles.fields}>
            <label className={styles.field}>
              <span>Apariencia</span>
              <select value={season} onChange={(event) => setSeason(event.target.value as DjCarlosSeason)}>
                {Object.entries(djCarlosSeasons).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            {season === "navidad" && (
              <>
                <label className={styles.check}>
                  <input type="checkbox" checked={snow} onChange={(event) => setSnow(event.target.checked)} />
                  Nieve durante el desplazamiento
                </label>
                <label className={styles.check}>
                  <input type="checkbox" checked={greeting} onChange={(event) => setGreeting(event.target.checked)} />
                  Saludo navideño antes de la música
                </label>
              </>
            )}
            {season !== "original" && (
              <label className={styles.check}>
                <input type="checkbox" checked={scheduled} onChange={(event) => {
                  setDay(djCarlosLocalDay());
                  setScheduled(event.target.checked);
                }} />
                Probar con fechas
              </label>
            )}
            {season !== "original" && scheduled && (
              <div className={styles.dates}>
                <label className={styles.field}>
                  <span>Desde</span>
                  <input type="date" max={end || undefined} value={start} onChange={(event) => setStart(event.target.value)} />
                </label>
                <label className={styles.field}>
                  <span>Hasta</span>
                  <input type="date" min={start || undefined} value={end} onChange={(event) => setEnd(event.target.value)} />
                </label>
                <p className={styles.scheduleNote} role="status">
                  {invalidDates ? "La fecha final debe ser igual o posterior a la inicial."
                    : !start && !end ? "Elige las fechas que quieres probar."
                      : inSeason ? "La fecha de este dispositivo está dentro de la temporada."
                        : "Fuera del periodo, se muestra el diseño original."}
                </p>
              </div>
            )}
          </div>
        </details>
      </aside>
    }>
      {children}
    </DjCarlosSeasonSurface>
  );
}

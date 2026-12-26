"use client";

import type { ReactNode } from "react";
import { DjCarlosSeasonContext } from "./dj-carlos-new-year";
import { DjCarlosSnowfall } from "./dj-carlos-snowfall";
import { DjCarlosGreetingEnabled } from "./use-dj-carlos-greeting";
import type { DjCarlosSeason, DjCarlosSeasonAppearance } from "@/lib/dj-carlos-seasonal";
import styles from "./dj-carlos-season-preview.module.css";

export function DjCarlosSeasonSurface({
  theme,
  appearance,
  greeting = theme === "ano-nuevo" ? appearance.newYearGreeting : appearance.greeting,
  now = null,
  officialSite = false,
  toolbar,
  children,
}: {
  theme: DjCarlosSeason;
  appearance: DjCarlosSeasonAppearance;
  greeting?: boolean;
  now?: number | null;
  officialSite?: boolean;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  const snowActive = theme === "navidad" && appearance.snow;
  if (theme === "original" && !toolbar) return children;

  return (
    <div
      className={styles.preview}
      data-dj-official={officialSite || undefined}
      data-dj-season={theme}
      data-dj-season-preview={Boolean(toolbar) || undefined}
      data-dj-snow-active={snowActive || undefined}
      data-dj-fireworks-active={(theme === "ano-nuevo" && appearance.fireworks) || undefined}
    >
      {toolbar}
      {snowActive && <DjCarlosSnowfall />}
      <DjCarlosGreetingEnabled.Provider value={(theme === "navidad" || theme === "ano-nuevo") && greeting}>
        <DjCarlosSeasonContext.Provider value={{ theme, now, appearance }}>
          {children}
        </DjCarlosSeasonContext.Provider>
      </DjCarlosGreetingEnabled.Provider>
    </div>
  );
}

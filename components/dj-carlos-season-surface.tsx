"use client";

import type { ReactNode } from "react";
import { DjCarlosSnowfall } from "./dj-carlos-snowfall";
import { DjCarlosGreetingEnabled } from "./use-dj-carlos-greeting";
import type { DjCarlosSeason } from "@/lib/dj-carlos-seasonal";
import styles from "./dj-carlos-season-preview.module.css";

export function DjCarlosSeasonSurface({
  theme,
  snow,
  greeting,
  officialSite = false,
  toolbar,
  children,
}: {
  theme: DjCarlosSeason;
  snow: boolean;
  greeting: boolean;
  officialSite?: boolean;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  const snowActive = theme === "navidad" && snow;
  if (theme === "original" && !toolbar) return children;

  return (
    <div
      className={styles.preview}
      data-dj-official={officialSite || undefined}
      data-dj-season={theme}
      data-dj-season-preview={Boolean(toolbar) || undefined}
      data-dj-snow-active={snowActive || undefined}
    >
      {toolbar}
      {snowActive && <DjCarlosSnowfall />}
      <DjCarlosGreetingEnabled.Provider value={theme === "navidad" && greeting}>
        {children}
      </DjCarlosGreetingEnabled.Provider>
    </div>
  );
}

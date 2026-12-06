import type { Metadata } from "next";
import { headers } from "next/headers";
import { DjCarlosTvPage } from "@/components/dj-carlos-tv-page";
import { normalizeDjCarlosPageConfig } from "@/lib/dj-carlos-page";
import djCarlosProductionSnapshot from "@/lib/dj-carlos-page-production-snapshot.json";
import { readStoredDjCarlosPageConfig } from "@/lib/dj-carlos-page-store";
import { activeDjCarlosSeason } from "@/lib/dj-carlos-seasonal";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "DJ Carlos Jiménez | Smart TV",
  description: "Vista de televisión para recorrer álbumes, canciones, listas y videos de DJ Carlos Jimenez con el control remoto.",
  robots: { index: false, follow: false },
};

async function readTvConfig(host: string) {
  const isLocal = ["127.0.0.1", "localhost", "10.0.2.2"].includes(host.split(":")[0]);
  if (isLocal) {
    try {
      const response = await fetch("https://www.firstlisten.net/DJCarlosJimenez/config", {
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      });
      if (response.ok) {
        const payload = await response.json() as { config?: unknown };
        if (payload.config) return normalizeDjCarlosPageConfig(payload.config);
      }
    } catch {
      // The saved production snapshot keeps the local-only TV preview usable offline.
    }
    return normalizeDjCarlosPageConfig(djCarlosProductionSnapshot);
  }
  return readStoredDjCarlosPageConfig();
}

export default async function DjCarlosTvRoute({
  searchParams,
}: {
  searchParams: Promise<{ tvApp?: string }>;
}) {
  const headerStore = await headers();
  const config = await readTvConfig((headerStore.get("host") ?? "").toLowerCase());
  const { tvApp } = await searchParams;
  return <DjCarlosTvPage
    config={{
      album: config.album,
      albums: config.albums,
      compilations: config.compilations.map(({ id, enabled, title, description, coverUrl, tracks }) => ({
        id, enabled, title, description, coverUrl, tracks: tracks.map(({ id, title, link }) => ({ id, title, link })),
      })),
      identity: { logoUrl: config.identity.logoUrl, portraitUrl: config.identity.portraitUrl },
      primaryPlayback: config.primaryPlayback,
      tracks: config.tracks.map(({ id, albumId, section, title, subtitle, mood, coverUrl, link }) => ({
        id, albumId, section, title, subtitle, mood, coverUrl, link,
      })),
      updatedAt: config.updatedAt,
    }}
    nativeApp={tvApp === "1"}
    season={activeDjCarlosSeason(config.seasonalAppearance)}
    snow={config.seasonalAppearance.snow}
  />;
}

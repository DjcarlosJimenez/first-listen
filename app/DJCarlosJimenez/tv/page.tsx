import type { Metadata } from "next";
import { headers } from "next/headers";
import { djCarlosCommercialIdentity } from "@/lib/dj-carlos-commercial-identity";
import { DjCarlosTvPage } from "@/components/dj-carlos-tv-page";
import { normalizeDjCarlosPageConfig } from "@/lib/dj-carlos-page";
import djCarlosProductionSnapshot from "@/lib/dj-carlos-page-production-snapshot.json";
import { readStoredDjCarlosPageConfig } from "@/lib/dj-carlos-page-store";
import { activeDjCarlosSeason } from "@/lib/dj-carlos-seasonal";
import { djCarlosPublicRoute, isDjCarlosOfficialHost, PUBLIC_ARTIST_HOST_HEADER, publicArtistUrlFor } from "@/lib/public-artist-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const headerStore = await headers();
  const host = headerStore.get(PUBLIC_ARTIST_HOST_HEADER) ?? headerStore.get("host");
  const artist = isDjCarlosOfficialHost(host) ? djCarlosCommercialIdentity.artist : "DJ Carlos Jiménez";
  return {
    title: `${artist} | Smart TV`,
    description: "Vista de televisión para recorrer álbumes, canciones, listas y videos de DJ Carlos Jimenez con el control remoto.",
    robots: { index: false, follow: false },
  };
}

async function readTvConfig(host: string) {
  const isLocal = ["127.0.0.1", "localhost", "10.0.2.2"].includes(host.split(":")[0]);
  if (isLocal) {
    try {
      const response = await fetch(publicArtistUrlFor(djCarlosPublicRoute, ["config"]), {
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
  const host = headerStore.get(PUBLIC_ARTIST_HOST_HEADER) ?? headerStore.get("host") ?? "";
  const config = await readTvConfig(host.toLowerCase());
  const { tvApp } = await searchParams;
  const officialSite = isDjCarlosOfficialHost(host);
  const now = Date.now();
  const season = activeDjCarlosSeason(config.seasonalAppearance, new Date(now));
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
    greetingEnabled={officialSite && season === "navidad" && config.seasonalAppearance.greeting}
    nativeApp={tvApp === "1"}
    now={now}
    officialSite={officialSite}
    season={season}
    appearance={config.seasonalAppearance}
  />;
}

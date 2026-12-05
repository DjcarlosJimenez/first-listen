import type { Metadata } from "next";
import { headers } from "next/headers";
import { DjCarlosArtistPage } from "@/components/dj-carlos-artist-page";
import { DjCarlosChristmasSky } from "@/components/dj-carlos-christmas-sky";
import { DjCarlosSeasonPreview } from "@/components/dj-carlos-season-preview";
import { DjCarlosSeasonSurface } from "@/components/dj-carlos-season-surface";
import { activeDjCarlosSeason, djCarlosSeasonFromQuery } from "@/lib/dj-carlos-seasonal";
import {
  DJ_CARLOS_LOGO_URL,
  normalizeDjCarlosPageConfig,
} from "@/lib/dj-carlos-page";
import djCarlosProductionSnapshot from "@/lib/dj-carlos-page-production-snapshot.json";
import {
  readDjCarlosPageConfig,
  readDjCarlosVideoPlayCounts,
} from "@/lib/dj-carlos-page-store";
import {
  djCarlosPublicRoute,
  findPublicArtistPageByHost,
  isDjCarlosOfficialHost,
  PUBLIC_ARTIST_HOST_HEADER,
  publicArtistUrlFor,
} from "@/lib/public-artist-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const headerStore = await headers();
  const artistHost = headerStore.get(PUBLIC_ARTIST_HOST_HEADER) ?? headerStore.get("host");
  const artistRoute = findPublicArtistPageByHost(artistHost);
  const onArtistHost = artistRoute?.kind === "dj-carlos";

  return {
    alternates: {
      canonical: publicArtistUrlFor(djCarlosPublicRoute),
    },
    title: isDjCarlosOfficialHost(artistHost)
      ? "DJ Carlos Jimenez | Página oficial"
      : "DJ Carlos Jimenez | First Listen",
    description:
      "Pagina oficial de DJ Carlos Jimenez en First Listen, con reproductor, album, Top Ten y videos oficiales.",
    manifest: onArtistHost ? "/manifest.webmanifest" : "/DJCarlosJimenez/manifest.webmanifest",
    applicationName: "DJ Carlos Jimenez",
    appleWebApp: {
      capable: true,
      title: "DJ Carlos",
      statusBarStyle: "black-translucent",
    },
    icons: {
      icon: [
        {
          url: "/artist/dj-carlos-jimenez/icon-192.png?v=blue-20261114-pwa4",
          sizes: "192x192",
          type: "image/png",
        },
      ],
      apple: [
        {
          url: "/artist/dj-carlos-jimenez/icon-192.png?v=blue-20261114-pwa4",
          sizes: "192x192",
          type: "image/png",
        },
      ],
    },
  };
}

type DjCarlosJimenezPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function DjCarlosJimenezPage({
  searchParams,
}: DjCarlosJimenezPageProps) {
  const headerStore = await headers();
  const params: Record<string, string | string[] | undefined> = searchParams
    ? await searchParams
    : {};
  const host = (headerStore.get("host") ?? "").toLowerCase();
  const isLocalHost = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(host);
  const previewSeason = isLocalHost && process.env.NODE_ENV === "development"
    ? djCarlosSeasonFromQuery(params.temporada)
    : null;
  const localPreview = params.localPreview;
  const useProductionSnapshot =
    isLocalHost &&
    (previewSeason !== null || localPreview === "1" ||
      (Array.isArray(localPreview) && localPreview.includes("1")));
  const [initialConfig, initialVideoPlayCounts] = await Promise.all([
    useProductionSnapshot
      ? Promise.resolve(normalizeDjCarlosPageConfig(djCarlosProductionSnapshot))
      : readDjCarlosPageConfig(),
    readDjCarlosVideoPlayCounts(),
  ]);

  const officialSite = isDjCarlosOfficialHost(headerStore.get(PUBLIC_ARTIST_HOST_HEADER) ?? host);
  const appearance = initialConfig.seasonalAppearance;
  const season = activeDjCarlosSeason(appearance);
  const page = (
    <DjCarlosArtistPage
      heroDecoration={previewSeason || season === "navidad" ? <DjCarlosChristmasSky /> : undefined}
      initialConfig={initialConfig}
      initialVideoPlayCounts={initialVideoPlayCounts}
      logoUrl={DJ_CARLOS_LOGO_URL}
      officialSite={officialSite}
    />
  );

  if (previewSeason) return <DjCarlosSeasonPreview initialSeason={previewSeason}>{page}</DjCarlosSeasonPreview>;

  return (
    <DjCarlosSeasonSurface theme={season} snow={appearance.snow} greeting={appearance.greeting} officialSite={officialSite}>
      {page}
    </DjCarlosSeasonSurface>
  );
}

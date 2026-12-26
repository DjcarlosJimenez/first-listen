import type { Metadata } from "next";
import { headers } from "next/headers";
import { djCarlosCommercialIdentity } from "@/lib/dj-carlos-commercial-identity";
import { DjCarlosArtistPage } from "@/components/dj-carlos-artist-page";
import { DjCarlosChristmasSky } from "@/components/dj-carlos-christmas-sky";
import { DjCarlosSeasonPreview } from "@/components/dj-carlos-season-preview";
import { DjCarlosSeasonSurface } from "@/components/dj-carlos-season-surface";
import { djCarlosPwaMetadataIcons, readDjCarlosPwaSeason } from "@/lib/dj-carlos-manifest";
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
  const officialSite = isDjCarlosOfficialHost(artistHost);

  return {
    alternates: {
      canonical: publicArtistUrlFor(djCarlosPublicRoute),
    },
    title: officialSite
      ? `${djCarlosCommercialIdentity.artist} | Página oficial`
      : "DJ Carlos Jimenez | First Listen",
    description: officialSite
      ? `Página oficial de ${djCarlosCommercialIdentity.composer}, con álbumes, Top Ten y videos.`
      : "Pagina oficial de DJ Carlos Jimenez en First Listen, con reproductor, album, Top Ten y videos oficiales.",
    manifest: onArtistHost ? "/manifest.webmanifest" : "/DJCarlosJimenez/manifest.webmanifest",
    applicationName: "DJ Carlos Jimenez",
    appleWebApp: {
      capable: true,
      title: "DJ Carlos",
      statusBarStyle: "black-translucent",
    },
    icons: djCarlosPwaMetadataIcons(await readDjCarlosPwaSeason(artistHost)),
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
  const now = Date.now();
  const season = activeDjCarlosSeason(appearance, new Date(now));
  const page = (
    <DjCarlosArtistPage
      heroDecoration={previewSeason || season === "navidad" ? <DjCarlosChristmasSky /> : undefined}
      initialConfig={initialConfig}
      initialVideoPlayCounts={initialVideoPlayCounts}
      logoUrl={DJ_CARLOS_LOGO_URL}
      officialSite={officialSite}
    />
  );

  if (previewSeason) return <DjCarlosSeasonPreview initialSeason={previewSeason} appearance={appearance} now={now}>{page}</DjCarlosSeasonPreview>;

  return (
    <DjCarlosSeasonSurface theme={season} appearance={appearance} now={now} officialSite={officialSite}>
      {page}
    </DjCarlosSeasonSurface>
  );
}

import type { Metadata } from "next";
import { headers } from "next/headers";
import { djCarlosCommercialIdentity } from "@/lib/dj-carlos-commercial-identity";
import { notFound } from "next/navigation";
import { DjCarlosArtistPage } from "@/components/dj-carlos-artist-page";
import { DjCarlosChristmasSky } from "@/components/dj-carlos-christmas-sky";
import { DjCarlosSeasonSurface } from "@/components/dj-carlos-season-surface";
import { djCarlosPwaMetadataIcons, readDjCarlosPwaSeason } from "@/lib/dj-carlos-manifest";
import { DJ_CARLOS_LOGO_URL } from "@/lib/dj-carlos-page";
import { activeDjCarlosSeason } from "@/lib/dj-carlos-seasonal";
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
export const revalidate = 0;

function wantsLocalPreview(
  searchParams?: Record<string, string | string[] | undefined>,
) {
  const value = searchParams?.localPreview;
  return Array.isArray(value) ? value.includes("1") : value === "1";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const config = await readDjCarlosPageConfig();
  const album = config.albums.find((item) => item.slug === slug);

  if (!album) {
    return {
      title: "Album DJ Carlos Jimenez | First Listen",
    };
  }

  const headerStore = await headers();
  const host = headerStore.get(PUBLIC_ARTIST_HOST_HEADER) ?? headerStore.get("host");
  const artistRoute = findPublicArtistPageByHost(host);
  const onArtistHost = artistRoute?.kind === "dj-carlos";

  return {
    alternates: {
      canonical: publicArtistUrlFor(djCarlosPublicRoute, ["album", album.slug]),
    },
    applicationName: "DJ Carlos Jimenez",
    appleWebApp: {
      capable: true,
      statusBarStyle: "black-translucent",
      title: "DJ Carlos",
    },
    description: album.description,
    icons: djCarlosPwaMetadataIcons(await readDjCarlosPwaSeason(host, config.seasonalAppearance)),
    manifest: onArtistHost ? "/manifest.webmanifest" : "/DJCarlosJimenez/manifest.webmanifest",
    title: `${album.title} | ${isDjCarlosOfficialHost(host) ? djCarlosCommercialIdentity.artist : "DJ Carlos Jimenez"}`,
  };
}

export default async function DjCarlosAlbumPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const [initialConfig, initialVideoPlayCounts, headerStore] = await Promise.all([
    readDjCarlosPageConfig(),
    readDjCarlosVideoPlayCounts(),
    headers(),
  ]);
  const host = headerStore.get(PUBLIC_ARTIST_HOST_HEADER) ?? headerStore.get("host");
  const album = initialConfig.albums.find((item) => item.slug === slug);

  if (!album && !wantsLocalPreview(query)) notFound();

  const officialSite = isDjCarlosOfficialHost(host);
  const appearance = initialConfig.seasonalAppearance;
  const now = Date.now();
  const season = officialSite ? activeDjCarlosSeason(appearance, new Date(now)) : "original";
  const page = (
    <DjCarlosArtistPage
      heroDecoration={season === "navidad" ? <DjCarlosChristmasSky /> : undefined}
      initialAlbumSlug={slug}
      initialConfig={initialConfig}
      initialVideoPlayCounts={initialVideoPlayCounts}
      logoUrl={DJ_CARLOS_LOGO_URL}
      officialSite={officialSite}
    />
  );

  return (
    <DjCarlosSeasonSurface theme={season} appearance={appearance} greeting={false} now={now} officialSite={officialSite}>
      {page}
    </DjCarlosSeasonSurface>
  );
}

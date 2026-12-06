import type { Metadata } from "next";
import { headers } from "next/headers";
import { djCarlosCommercialIdentity } from "@/lib/dj-carlos-commercial-identity";
import { ArtistLinkHubPage } from "@/components/artist-link-hub";
import { DjCarlosChristmasSky } from "@/components/dj-carlos-christmas-sky";
import { DjCarlosSeasonSurface } from "@/components/dj-carlos-season-surface";
import { djCarlosPwaMetadataIcons, readDjCarlosPwaSeason } from "@/lib/dj-carlos-manifest";
import { activeDjCarlosSeason } from "@/lib/dj-carlos-seasonal";
import {
  DJ_CARLOS_LOGO_URL,
  normalizeDjCarlosPageConfig,
} from "@/lib/dj-carlos-page";
import djCarlosProductionSnapshot from "@/lib/dj-carlos-page-production-snapshot.json";
import { readDjCarlosPageConfig } from "@/lib/dj-carlos-page-store";
import { djCarlosPublicRoute, isDjCarlosOfficialHost, PUBLIC_ARTIST_HOST_HEADER, publicArtistUrlFor } from "@/lib/public-artist-pages";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const headerStore = await headers();
  const host = headerStore.get(PUBLIC_ARTIST_HOST_HEADER) ?? headerStore.get("host");
  const officialSite = isDjCarlosOfficialHost(host);
  return {
    alternates: { canonical: publicArtistUrlFor(djCarlosPublicRoute, ["enlaces"]) },
    description: "Música, comunidad y plataformas oficiales de DJ Carlos Jimenez.",
    title: officialSite ? `Enlaces oficiales | ${djCarlosCommercialIdentity.artist}` : "Enlaces oficiales de DJ Carlos Jimenez | First Listen",
    ...(officialSite ? {
      applicationName: "DJ Carlos Jimenez",
      appleWebApp: { capable: true, title: "DJ Carlos", statusBarStyle: "black-translucent" },
      icons: djCarlosPwaMetadataIcons(await readDjCarlosPwaSeason(host)),
      manifest: "/manifest.webmanifest",
    } : {}),
  };
}

export default async function DjCarlosLinksPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParams ? await searchParams : {};
  const headerStore = await headers();
  const host = (headerStore.get("host") ?? "").toLowerCase();
  const localPreview = params.localPreview;
  const useProductionSnapshot =
    (host.startsWith("127.0.0.1") || host.startsWith("localhost")) &&
    (localPreview === "1" ||
      (Array.isArray(localPreview) && localPreview.includes("1")));
  const config = useProductionSnapshot
    ? normalizeDjCarlosPageConfig(djCarlosProductionSnapshot)
    : await readDjCarlosPageConfig();

  const officialSite = isDjCarlosOfficialHost(headerStore.get(PUBLIC_ARTIST_HOST_HEADER) ?? host);
  const appearance = config.seasonalAppearance;
  const season = activeDjCarlosSeason(appearance);
  const page = (
    <ArtistLinkHubPage
      accentColor="#2ee8ff"
      artistLogoUrl={config.identity.logoUrl || DJ_CARLOS_LOGO_URL}
      artistName={officialSite ? djCarlosCommercialIdentity.artist : "DJ Carlos Jimenez"}
      artistPortraitUrl={
        config.identity.showPortrait ? config.identity.portraitUrl : undefined
      }
      artistUrl={officialSite ? "/" : "/DJCarlosJimenez"}
      heroDecoration={officialSite && season === "navidad" ? <DjCarlosChristmasSky /> : undefined}
      links={config.platformLinks}
      officialSite={officialSite}
    />
  );

  return officialSite ? (
    <DjCarlosSeasonSurface theme={season} snow={appearance.snow} greeting={false} officialSite>
      {page}
    </DjCarlosSeasonSurface>
  ) : page;
}

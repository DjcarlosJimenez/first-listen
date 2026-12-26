import type { Metadata } from "next";
import { headers } from "next/headers";
import { djCarlosCommercialIdentity } from "@/lib/dj-carlos-commercial-identity";
import { ArtistLinkHubPage } from "@/components/artist-link-hub";
import newYearStyles from "@/components/dj-carlos-new-year.module.css";
import { DjCarlosChristmasSky } from "@/components/dj-carlos-christmas-sky";
import { DjCarlosNewYearCountdown, DjCarlosNewYearFireworks } from "@/components/dj-carlos-new-year";
import { DjCarlosSeasonSurface } from "@/components/dj-carlos-season-surface";
import { djCarlosPwaMetadataIcons, readDjCarlosPwaSeason } from "@/lib/dj-carlos-manifest";
import { activeDjCarlosSeason, djCarlosSeasonLogo } from "@/lib/dj-carlos-seasonal";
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
  const now = Date.now();
  const season = activeDjCarlosSeason(appearance, new Date(now));
  const isNewYear = officialSite && season === "ano-nuevo";
  const fireworksActive = isNewYear && appearance.fireworks;
  const regularLogo = config.identity.logoUrl || DJ_CARLOS_LOGO_URL;
  const page = (
    <ArtistLinkHubPage
      accentColor="#2ee8ff"
      artistLogoUrl={(officialSite && djCarlosSeasonLogo(season, appearance)) || regularLogo}
      generalLogoUrl={regularLogo}
      artistName={officialSite ? djCarlosCommercialIdentity.artist : "DJ Carlos Jimenez"}
      artistPortraitUrl={
        config.identity.showPortrait ? config.identity.portraitUrl : undefined
      }
      artistUrl={officialSite ? "/" : "/DJCarlosJimenez"}
      artistWebsiteBanner={officialSite ? "/artist/dj-carlos-jimenez/enlaces/pagina-oficial-v1.webp" : undefined}
      heroDecoration={officialSite && season === "navidad" ? <DjCarlosChristmasSky /> : undefined}
      pageClassName={fireworksActive ? newYearStyles.fireworksSurface : undefined}
      pageDecoration={fireworksActive ? <DjCarlosNewYearFireworks /> : undefined}
      heroNotice={isNewYear ? <DjCarlosNewYearCountdown now={now} year={appearance.newYear} fireworks={fireworksActive} /> : undefined}
      links={config.platformLinks}
      officialSite={officialSite}
    />
  );

  return officialSite ? (
    <DjCarlosSeasonSurface theme={season} appearance={appearance} greeting={false} officialSite>
      {page}
    </DjCarlosSeasonSurface>
  ) : page;
}

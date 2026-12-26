import type { MetadataRoute } from "next";

import { DJ_CARLOS_LOGO_URL } from "@/lib/dj-carlos-page";
import { readDjCarlosSeasonAppearance } from "@/lib/dj-carlos-page-store";
import {
  activeDjCarlosSeason,
  type DjCarlosSeason,
  type DjCarlosSeasonAppearance,
} from "@/lib/dj-carlos-seasonal";
import { isDjCarlosOfficialHost } from "@/lib/public-artist-pages";

const DJ_CARLOS_ICON_192_URL = "/artist/dj-carlos-jimenez/icon-192.png?v=blue-20261114-pwa4";
const DJ_CARLOS_ICON_512_URL = "/artist/dj-carlos-jimenez/icon-512.png?v=blue-20261114-pwa4";

const christmasIconBase = "/artist/dj-carlos-jimenez/navidad";

function djCarlosIconUrls(season: DjCarlosSeason) {
  if (season === "navidad") {
    return {
      icon192: christmasIconBase + "/pwa-icon-192-v1.png",
      icon512: christmasIconBase + "/pwa-icon-512-v1.png",
      maskable192: christmasIconBase + "/pwa-maskable-192-v1.png",
      maskable512: christmasIconBase + "/pwa-maskable-512-v1.png",
    };
  }
  if (season === "ano-nuevo") {
    const base = "/artist/dj-carlos-jimenez/ano-nuevo";
    return {
      icon192: base + "/icon-2027-192-v1.png",
      icon512: base + "/icon-2027-512-v1.png",
      maskable192: base + "/maskable-2027-192-v1.png",
      maskable512: base + "/maskable-2027-512-v1.png",
    };
  }
  return {
    icon192: DJ_CARLOS_ICON_192_URL,
    icon512: DJ_CARLOS_ICON_512_URL,
    maskable192: DJ_CARLOS_ICON_192_URL,
    maskable512: DJ_CARLOS_ICON_512_URL,
  };
}

export async function readDjCarlosPwaSeason(
  host: string | null,
  appearance?: DjCarlosSeasonAppearance,
): Promise<DjCarlosSeason> {
  if (!isDjCarlosOfficialHost(host)) return "original";
  return activeDjCarlosSeason(appearance ?? await readDjCarlosSeasonAppearance());
}

export function djCarlosPwaMetadataIcons(season: DjCarlosSeason) {
  const icon = { url: djCarlosIconUrls(season).icon192, sizes: "192x192", type: "image/png" };
  return { apple: [{ ...icon, rel: "apple-touch-icon" }], icon: [icon] };
}

export function createDjCarlosManifest({
  rootScope = false,
  season = "original",
}: {
  rootScope?: boolean;
  season?: DjCarlosSeason;
} = {}): MetadataRoute.Manifest {
  const { icon192, icon512, maskable192, maskable512 } = djCarlosIconUrls(season);
  const startUrl = rootScope ? "/" : "/DJCarlosJimenez";
  const scope = rootScope ? "/" : "/DJCarlosJimenez";
  const id = rootScope ? "/" : "/DJCarlosJimenez";

  return {
    background_color: "#050505",
    description:
      "Pagina oficial de DJ Carlos Jimenez: album, Top Ten y videos oficiales.",
    categories: ["music", "entertainment"],
    dir: "ltr",
    display: "standalone",
    display_override: ["standalone", "minimal-ui", "browser"],
    icons: [
      {
        purpose: "any",
        sizes: "192x192",
        src: icon192,
        type: "image/png",
      },
      {
        purpose: "any",
        sizes: "512x512",
        src: icon512,
        type: "image/png",
      },
      {
        purpose: "maskable",
        sizes: "192x192",
        src: maskable192,
        type: "image/png",
      },
      {
        purpose: "maskable",
        sizes: "512x512",
        src: maskable512,
        type: "image/png",
      },
    ],
    id,
    lang: "es-US",
    name: "DJ Carlos Jimenez",
    orientation: "any",
    screenshots: [
      {
        form_factor: "narrow",
        label: "DJ Carlos Jimenez",
        sizes: "512x512",
        src: icon512,
        type: "image/png",
      },
    ],
    shortcuts: [
      {
        description: "Abrir la pagina oficial de DJ Carlos",
        icons: [
          {
            sizes: "192x192",
            src: icon192,
            type: "image/png",
          },
        ],
        name: "Pagina oficial",
        short_name: "DJ Carlos",
        url: startUrl,
      },
    ],
    scope,
    short_name: "DJ Carlos",
    start_url: startUrl,
    theme_color: "#2ee8ff",
  };
}

export const DJ_CARLOS_MANIFEST_LOGO_URL = DJ_CARLOS_LOGO_URL;

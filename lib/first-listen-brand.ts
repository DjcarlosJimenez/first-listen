export const FIRST_LISTEN_BRAND_VERSION = "official-mark-20261114-pwa4";

export function firstListenBrandAsset(path: string) {
  return `${path}?v=${FIRST_LISTEN_BRAND_VERSION}`;
}

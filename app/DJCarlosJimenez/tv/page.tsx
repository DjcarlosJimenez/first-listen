import type { Metadata } from "next";
import { headers } from "next/headers";
import { DjCarlosTvPage } from "@/components/dj-carlos-tv-page";
import { normalizeDjCarlosPageConfig } from "@/lib/dj-carlos-page";
import djCarlosProductionSnapshot from "@/lib/dj-carlos-page-production-snapshot.json";
import { readDjCarlosPageConfig } from "@/lib/dj-carlos-page-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "DJ Carlos Jimenez TV | FirstListen",
  description: "Vista de televisión para recorrer álbumes, canciones, listas y videos de DJ Carlos Jimenez con el control remoto.",
  robots: { index: false, follow: false },
};

async function readTvConfig(host: string) {
  const isLocal = ["127.0.0.1", "localhost", "10.0.2.2"].includes(host.split(":")[0]);
  if (isLocal) {
    try {
      const response = await fetch("https://www.firstlisten.net/DJCarlosJimenez/config", {
        cache: "no-store",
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
  return readDjCarlosPageConfig();
}

export default async function DjCarlosTvRoute({
  searchParams,
}: {
  searchParams: Promise<{ tvApp?: string }>;
}) {
  const headerStore = await headers();
  const config = await readTvConfig((headerStore.get("host") ?? "").toLowerCase());
  const { tvApp } = await searchParams;
  return <DjCarlosTvPage config={config} nativeApp={tvApp === "1"} />;
}

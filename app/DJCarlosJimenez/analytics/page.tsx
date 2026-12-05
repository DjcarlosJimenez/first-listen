import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SiteAnalyticsDashboard } from "@/components/site-analytics-dashboard";
import { hasOwnerAccess } from "@/lib/admin-access";
import {
  DJ_CARLOS_ADMIN_COOKIE_NAME,
  hasDjCarlosAdminSession,
} from "@/lib/dj-carlos-admin-auth";
import { createClient } from "@/lib/supabase/server";
import { findPublicArtistPageByHost, isDjCarlosOfficialHost, PUBLIC_ARTIST_HOST_HEADER } from "@/lib/public-artist-pages";

export const dynamic = "force-dynamic";

async function hasOwnerSession() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return false;
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, founder_number")
      .eq("id", user.id)
      .maybeSingle();
    return hasOwnerAccess(profile, user.email);
  } catch {
    return false;
  }
}

export default async function DjCarlosAnalyticsPage() {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const host = headerStore.get(PUBLIC_ARTIST_HOST_HEADER) ?? headerStore.get("host");
  const artistHost = findPublicArtistPageByHost(host);
  const artistAccess = hasDjCarlosAdminSession(
    cookieStore.getAll(DJ_CARLOS_ADMIN_COOKIE_NAME),
  );
  const ownerAccess = await hasOwnerSession();
  if (!artistAccess && !ownerAccess) redirect("/DJCarlosJimenez/admin");

  return (
    <SiteAnalyticsDashboard
      allowedScopes={ownerAccess ? ["artist", "platform"] : ["artist"]}
      artistSlug="djcarlosjimenez"
      backHref={artistHost ? "/admin" : "/DJCarlosJimenez/admin"}
      initialScope="artist"
      officialArtist={isDjCarlosOfficialHost(host)}
      reportEndpoint={artistHost ? "/analytics/report" : "/DJCarlosJimenez/analytics/report"}
    />
  );
}

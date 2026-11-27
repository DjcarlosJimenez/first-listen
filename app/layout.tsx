import type { Metadata, Viewport } from "next";
import { PlatformRuntime } from "@/components/platform-runtime";
import { PwaInstallProvider } from "@/components/pwa-install-prompt";
import { SiteAnalyticsTracker } from "@/components/site-analytics-tracker";
import { getAppVersion } from "@/lib/app-version";
import { firstListenBrandAsset } from "@/lib/first-listen-brand";
import {
  defaultPlatformControlConfig,
  mapPlatformControlState,
  type PlatformControlState,
} from "@/lib/platform-control";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";
import "./artist-video-viewer.css";
import "./artist-link-brand-overrides.css";
import "./unified.css";

const installPromptCaptureScript = `
(function () {
  if (window.__firstListenInstallPromptCaptureReady) return;
  window.__firstListenInstallPromptCaptureReady = true;
  window.__firstListenInstallPromptEvent = null;
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    window.__firstListenInstallPromptEvent = event;
    window.dispatchEvent(new Event("first-listen:install-prompt-captured"));
  });
})();
`;

export const metadata: Metadata = {
  title: "First Listen - Real Listeners. Real Viewers. Real Reactions.",
  description:
    "Get your first listens, views, reactions, and engagement from real people before spending money on promotion.",
  // Keep this URL stable so Android recognizes updates as the same installed app.
  manifest: "/manifest.webmanifest",
  applicationName: "First Listen",
  appleWebApp: {
    capable: true,
    title: "First Listen",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
  icons: {
    icon: [
      { url: firstListenBrandAsset("/favicon.ico") },
      {
        url: firstListenBrandAsset("/icons/first-listen-16x16.png"),
        sizes: "16x16",
        type: "image/png",
      },
      {
        url: firstListenBrandAsset("/icons/first-listen-32x32.png"),
        sizes: "32x32",
        type: "image/png",
      },
      {
        url: firstListenBrandAsset("/icons/first-listen-48x48.png"),
        sizes: "48x48",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: firstListenBrandAsset("/icons/first-listen-180x180.png"),
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#030812",
  colorScheme: "light dark",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialState: PlatformControlState = {
    config: defaultPlatformControlConfig,
    previewActive: false,
    publishedVersion: 1,
    draftRevision: 1,
  };
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_platform_runtime");
    if (!error) initialState = mapPlatformControlState(data);
  } catch {
    initialState = {
      config: defaultPlatformControlConfig,
      previewActive: false,
      publishedVersion: 1,
      draftRevision: 1,
    };
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: installPromptCaptureScript }} />
      </head>
      <body>
        <PwaInstallProvider currentVersion={getAppVersion()}>
          <PlatformRuntime initialState={initialState} />
          <SiteAnalyticsTracker />
          {children}
        </PwaInstallProvider>
      </body>
    </html>
  );
}

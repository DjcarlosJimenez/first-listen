"use client";

import Image from "next/image";
import Link from "next/link";
import {
  createContext,
  type CSSProperties,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useParams, usePathname } from "next/navigation";
import { Download, Share2, Smartphone } from "lucide-react";
import type { InterfaceLocale } from "@/lib/catalog";
import { firstListenBrandAsset } from "@/lib/first-listen-brand";
import { findPublicArtistPageByHost, isDjCarlosOfficialHost } from "@/lib/public-artist-pages";
import officialStyles from "./dj-carlos-official-ui.module.css";
import { useInterfaceLocale } from "@/lib/use-interface-locale";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

declare global {
  interface Window {
    __firstListenInstallPromptCaptureReady?: boolean;
    __firstListenInstallPromptEvent?: BeforeInstallPromptEvent | null;
  }
}

type PwaInstallContextValue = {
  androidDevice: boolean;
  officialSmartTv: boolean;
  inAppBrowser: boolean;
  installPromptChecked: boolean;
  installed: boolean;
  installing: boolean;
  iosDevice: boolean;
  iosSafari: boolean;
  nativePromptAvailable: boolean;
  refreshing: boolean;
  updateAvailable: boolean;
  artistInstallBrand: ArtistInstallBrand | null;
  requestInstall: () => Promise<void>;
  registerArtistInstallBrand: (brand: ArtistInstallBrand | null) => void;
  dismissInstructions: () => void;
  hideInstructionsForSession: () => void;
  dismissUpdate: () => void;
  refreshApp: () => void;
};

const PwaInstallContext = createContext<PwaInstallContextValue | null>(null);

const DISMISS_KEY = "first-listen-install-dismissed-at";
const DJ_CARLOS_DISMISS_KEY = `${DISMISS_KEY}:dj-carlos`;
const ARTIST_DISMISS_KEY_PREFIX = `${DISMISS_KEY}:artist:`;
const SESSION_PROMPT_KEY = "first-listen-install-shown-session";
const DJ_CARLOS_SESSION_PROMPT_KEY = `${SESSION_PROMPT_KEY}:dj-carlos`;
const ARTIST_SESSION_PROMPT_KEY_PREFIX = `${SESSION_PROMPT_KEY}:artist:`;
const DISMISS_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const INSTALL_INSTRUCTION_DELAY_MS = 45000;
const ARTIST_INSTALL_INSTRUCTION_DELAY_MS = 2500;
const UPDATE_REMINDER_MS = 10 * 60 * 1000;
const VERSION_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const DJ_CARLOS_PATH_PREFIX = "/DJCarlosJimenez";
const DJ_CARLOS_ICON_URL =
  "/artist/dj-carlos-jimenez/icon-192.png?v=blue-20261114-pwa4";
const FIRST_LISTEN_ICON_URL = firstListenBrandAsset(
  "/icons/first-listen-192x192.png",
);
const INSTALL_PROMPT_CAPTURED_EVENT = "first-listen:install-prompt-captured";

export type ArtistInstallBrand = {
  accentColor: string;
  logoUrl: string;
  name: string;
  slug: string;
};

type InstallPromptBrand = {
  actionLabel: string;
  cardClassName: string;
  iconUrl: string | null;
  iosInstruction: ReactNode;
  manualInstruction: string;
  nativeInstruction: string;
  style?: CSSProperties;
  title: string;
};

function isDjCarlosPath(pathname: string | null) {
  return (
    pathname?.toLocaleLowerCase("en-US").startsWith(
      DJ_CARLOS_PATH_PREFIX.toLocaleLowerCase("en-US"),
    ) ?? false
  );
}

function isDjCarlosHost() {
  if (typeof window === "undefined") return false;
  return findPublicArtistPageByHost(window.location.hostname)?.kind === "dj-carlos";
}

function isOfficialArtistInstallHost() {
  return typeof window !== "undefined" && isDjCarlosOfficialHost(window.location.hostname);
}

function isDjCarlosExperience(pathname: string | null) {
  return isDjCarlosPath(pathname) || isDjCarlosHost();
}

function installPromptBrandFor(
  pathname: string | null,
  spanish: boolean,
  artistBrand: ArtistInstallBrand | null,
): InstallPromptBrand {
  if (artistBrand) {
    const artistName = artistBrand.name;
    return {
      actionLabel: spanish ? `Instalar ${artistName}` : `Install ${artistName}`,
      cardClassName: "pwa-install-card artist-pwa-install-card",
      iconUrl: artistBrand.logoUrl || null,
      iosInstruction: (
        <>
          {spanish ? "En iPhone o iPad, toca Compartir" : "On iPhone or iPad, tap Share"}{" "}
          <Share2 size={13} />{" "}
          {spanish
            ? `y luego Agregar a inicio para entrar directamente a ${artistName}.`
            : `then Add to Home Screen for direct access to ${artistName}.`}
        </>
      ),
      manualInstruction: spanish
        ? `Instala la pagina de ${artistName} para tenerla en tu pantalla de inicio.`
        : `Install ${artistName}'s page on your home screen.`,
      nativeInstruction: spanish
        ? `Agrega ${artistName} a tu pantalla de inicio con su propio logo.`
        : `Add ${artistName} to your home screen with its own logo.`,
      style: {
        "--pwa-artist-accent": artistBrand.accentColor,
      } as CSSProperties,
      title: spanish ? `Instalar ${artistName}` : `Install ${artistName}`,
    };
  }

  const artistPage = isDjCarlosExperience(pathname);
  if (artistPage) {
    const officialSite = isOfficialArtistInstallHost();
    const officialInstruction = "Agrega DJ Carlos a tu pantalla de inicio para abrir su página oficial en este dominio.";
    return {
      actionLabel: spanish ? "Instalar DJ Carlos" : "Install DJ Carlos",
      cardClassName: "pwa-install-card djcx-pwa-install-card",
      iconUrl: DJ_CARLOS_ICON_URL,
      iosInstruction: (
        <>
          {spanish ? "En iPhone o iPad, toca Compartir" : "On iPhone or iPad, tap Share"}{" "}
          <Share2 size={13} />{" "}
          {spanish
            ? "y luego Agregar a inicio para entrar facil y rapido a DJ Carlos."
            : "then Add to Home Screen for fast access to DJ Carlos."}
        </>
      ),
      manualInstruction: officialSite ? officialInstruction : spanish
        ? "Instala un acceso directo para entrar facil y rapido a la pagina de DJ Carlos."
        : "Install a shortcut for fast access to the DJ Carlos page.",
      nativeInstruction: officialSite ? officialInstruction : spanish
        ? "Instala un acceso directo con el logo de DJ Carlos para entrar facil y rapido a su pagina."
        : "Install a shortcut with your logo to open DJ Carlos quickly.",
      title: spanish ? "Instalar DJ Carlos" : "Install DJ Carlos",
    };
  }

  return {
    actionLabel: spanish ? "Instalar" : "Install",
    cardClassName: "pwa-install-card",
    iconUrl: FIRST_LISTEN_ICON_URL,
    iosInstruction: (
      <>
        {spanish ? "En iPhone o iPad, toca Compartir" : "On iPhone or iPad, tap Share"}{" "}
        <Share2 size={13} />{" "}
        {spanish ? "y luego Agregar a inicio." : "then Add to Home Screen."}
      </>
    ),
    manualInstruction: spanish
      ? "Usa el menú del navegador para instalar o agregar First Listen."
      : "Use your browser menu to install or add First Listen.",
    nativeInstruction: spanish
      ? "Agrega First Listen a tu pantalla de inicio para volver más rápido."
      : "Add First Listen to your home screen and return faster.",
    title: spanish ? "Instalar First Listen" : "Install First Listen",
  };
}

async function readServiceWorkerVersion() {
  try {
    const response = await fetch(`/service-worker.js?version-check=${Date.now()}`, {
      cache: "no-store",
    });
    if (!response.ok) return null;
    const source = await response.text();
    const match = source.match(/CACHE_VERSION\s*=\s*["']([^"']+)["']/);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

async function readLatestAppVersion() {
  try {
    const response = await fetch(`/api/app-version?version-check=${Date.now()}`, {
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { version?: unknown };
    const version = typeof data.version === "string" ? data.version.trim() : "";
    return version || null;
  } catch {
    return null;
  }
}

function isStandaloneMode() {
  if (typeof window === "undefined") return false;
  const navigatorWithStandalone = window.navigator as Navigator & {
    standalone?: boolean;
  };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    navigatorWithStandalone.standalone === true
  );
}

function isIosDevice() {
  if (typeof window === "undefined") return false;
  const userAgent = window.navigator.userAgent;
  const platform = window.navigator.platform;
  const touchPoints = window.navigator.maxTouchPoints;
  return (
    /iPad|iPhone|iPod/.test(userAgent) ||
    (platform === "MacIntel" && touchPoints > 1)
  );
}

function isAndroidDevice() {
  if (typeof window === "undefined") return false;
  return /Android/i.test(window.navigator.userAgent);
}

function isLikelyInAppBrowser() {
  if (typeof window === "undefined") return false;
  return /FBAN|FBAV|Instagram|Line\/|TikTok|Twitter|LinkedInApp|WhatsApp/i.test(
    window.navigator.userAgent,
  );
}

function isIosSafari() {
  if (typeof window === "undefined") return false;
  const userAgent = window.navigator.userAgent;
  const isSafari =
    /Safari/.test(userAgent) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
  return isIosDevice() && isSafari;
}

function canRegisterServiceWorkerHere() {
  if (typeof window === "undefined") return false;
  const { hostname, protocol } = window.location;
  return (
    protocol === "https:" ||
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "[::1]"
  );
}

function recentlyDismissed(key = DISMISS_KEY) {
  try {
    const value = window.localStorage.getItem(key);
    if (!value) return false;
    if (value === "never") return true;
    const dismissedAt = Number(value);
    return Number.isFinite(dismissedAt) && Date.now() - dismissedAt < DISMISS_WINDOW_MS;
  } catch {
    return false;
  }
}

function markDismissed(key = DISMISS_KEY, permanently = false) {
  try {
    window.localStorage.setItem(key, permanently ? "never" : String(Date.now()));
  } catch {
    // Some private browsing modes can block localStorage. The prompt can still hide for this session.
  }
}

function alreadyShownThisSession(key: string) {
  try {
    return window.sessionStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

function markShownThisSession(key: string) {
  try {
    window.sessionStorage.setItem(key, "true");
  } catch {
    // sessionStorage can be blocked; the visible state still prevents repeated prompts.
  }
}

export function PwaInstallProvider({
  children,
  currentVersion,
}: {
  children: ReactNode;
  currentVersion: string;
}) {
  const pathname = usePathname();
  const params = useParams();
  const dynamicArtistPage = Boolean(params?.artistSlug);
  const artistPreviewPage = pathname?.startsWith("/artist-template-preview") === true;
  const artistAdminPage = dynamicArtistPage && pathname?.toLowerCase().endsWith("/admin");
  const artistTvPage = /^\/(?:djcarlosjimenez\/)?tv\/?$/i.test(pathname ?? "");
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [artistInstallBrand, setArtistInstallBrand] =
    useState<ArtistInstallBrand | null>(null);
  const [installPromptChecked, setInstallPromptChecked] = useState(false);
  const [androidDevice, setAndroidDevice] = useState(false);
  const [officialSmartTv, setOfficialSmartTv] = useState(false);
  const [inAppBrowser, setInAppBrowser] = useState(false);
  const [iosDevice, setIosDevice] = useState(false);
  const [visible, setVisible] = useState(false);
  const [iosSafari, setIosSafari] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [installing, setInstalling] = useState(false);
  const installingRef = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const updateVersionRef = useRef<string | null>(null);
  const updateReminderTimerRef = useRef<number | null>(null);
  const artistPromptSuppressed = artistPreviewPage || artistAdminPage || artistTvPage ||
    (officialSmartTv && !promptEvent) ||
    (dynamicArtistPage && !artistInstallBrand);
  // Installed artist apps need the same version notification as FirstListen.
  const updatePromptSuppressed = artistPreviewPage;

  const registerArtistInstallBrand = useCallback(
    (brand: ArtistInstallBrand | null) => setArtistInstallBrand(brand),
    [],
  );

  const clearUpdateReminder = useCallback(() => {
    if (updateReminderTimerRef.current === null) return;
    window.clearTimeout(updateReminderTimerRef.current);
    updateReminderTimerRef.current = null;
  }, []);

  const showUpdateAvailable = useCallback(
    (version: string | null = null) => {
      if (version && version !== updateVersionRef.current) {
        updateVersionRef.current = version;
      }
      clearUpdateReminder();
      setUpdateAvailable(true);
    },
    [clearUpdateReminder],
  );

  const checkForAppUpdate = useCallback(async () => {
    const latestVersion = await readLatestAppVersion();
    if (
      !latestVersion ||
      latestVersion === "development" ||
      currentVersion === "development" ||
      latestVersion === currentVersion
    ) {
      return;
    }
    showUpdateAvailable(latestVersion);
  }, [currentVersion, showUpdateAvailable]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone = isStandaloneMode();
    const serviceWorkerSupported = "serviceWorker" in navigator;
    const hadControllerOnLoad =
      serviceWorkerSupported && Boolean(navigator.serviceWorker.controller);
    let removeUpdateListener: (() => void) | undefined;
    let cancelled = false;

    const notifyUpdateAvailable = () => {
      if (!hadControllerOnLoad || cancelled) return;
      void readServiceWorkerVersion().then((version) => {
        if (cancelled) return;
        showUpdateAvailable(version);
      });
    };

    const watchRegistration = (registration: ServiceWorkerRegistration) => {
      const onUpdateFound = () => {
        const worker = registration.installing;
        if (!worker) return;
        worker.addEventListener("statechange", () => {
          if (
            (worker.state === "installed" || worker.state === "activated") &&
            navigator.serviceWorker.controller
          ) {
            notifyUpdateAvailable();
          }
        });
      };

      registration.addEventListener("updatefound", onUpdateFound);
      if (registration.waiting && navigator.serviceWorker.controller) {
        notifyUpdateAvailable();
      }
      return () => registration.removeEventListener("updatefound", onUpdateFound);
    };

    setInstalled(standalone);
    document.documentElement.dataset.pwaStandalone = String(standalone);
    setAndroidDevice(isAndroidDevice());
    setOfficialSmartTv(isOfficialArtistInstallHost() && /web[o0]s|smart-tv|smarttv|tizen|netcast|hbbtv/i.test(navigator.userAgent));
    setInAppBrowser(isLikelyInAppBrowser());
    setIosDevice(isIosDevice());
    setIosSafari(isIosSafari());
    const installCheckTimer = window.setTimeout(() => {
      setInstallPromptChecked(true);
    }, 3000);

    if (
      serviceWorkerSupported &&
      canRegisterServiceWorkerHere()
    ) {
      const register = () => {
        navigator.serviceWorker
          .register("/service-worker.js", {
            scope: "/",
            updateViaCache: "none",
          })
          .then((registration) => {
            if (cancelled) return;
            removeUpdateListener?.();
            removeUpdateListener = watchRegistration(registration);
            registration.update().catch(() => undefined);
          })
          .catch(() => undefined);
      };
      if (document.readyState === "complete") register();
      else window.addEventListener("load", register, { once: true });
    }

    const storeInstallPrompt = (event: BeforeInstallPromptEvent) => {
      event.preventDefault();
      window.__firstListenInstallPromptEvent = event;
      setPromptEvent(event);
      setInstallPromptChecked(true);
    };
    const applyCapturedInstallPrompt = () => {
      const capturedEvent = window.__firstListenInstallPromptEvent;
      if (!capturedEvent) return;
      setPromptEvent(capturedEvent);
      setInstallPromptChecked(true);
    };
    const onBeforeInstallPrompt = (event: Event) => {
      storeInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setVisible(false);
      setPromptEvent(null);
      window.__firstListenInstallPromptEvent = null;
      document.documentElement.dataset.pwaStandalone = "true";
    };
    const onDisplayModeChange = (event: MediaQueryListEvent) => {
      setInstalled(event.matches);
      document.documentElement.dataset.pwaStandalone = String(event.matches);
      if (event.matches) setVisible(false);
    };
    const onControllerChange = () => {
      if (navigator.serviceWorker.controller) notifyUpdateAvailable();
    };
    const onFocus = () => {
      if (document.hidden) return;
      void checkForAppUpdate();
      if (serviceWorkerSupported) {
        void navigator.serviceWorker
          .getRegistration("/")
          .then((registration) => registration?.update())
          .catch(() => undefined);
      }
      if (updateVersionRef.current && !document.hidden) {
        showUpdateAvailable(updateVersionRef.current);
      }
    };

    const updateUrl = new URL(window.location.href);
    if (
      process.env.NODE_ENV === "development" &&
      updateUrl.searchParams.get("previewAppUpdate") === "1"
    ) {
      showUpdateAvailable("preview-update");
    }
    if (updateUrl.searchParams.has("app-update")) {
      updateUrl.searchParams.delete("app-update");
      window.history.replaceState(window.history.state, "", updateUrl.toString());
    }

    const initialVersionCheckTimer = window.setTimeout(() => {
      void checkForAppUpdate();
    }, 1500);
    const versionCheckInterval = window.setInterval(() => {
      if (!document.hidden) void checkForAppUpdate();
    }, VERSION_CHECK_INTERVAL_MS);

    applyCapturedInstallPrompt();
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener(INSTALL_PROMPT_CAPTURED_EVENT, applyCapturedInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    if (serviceWorkerSupported) {
      navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
    }
    const media = window.matchMedia("(display-mode: standalone)");
    if (media.addEventListener) media.addEventListener("change", onDisplayModeChange);
    else media.addListener?.(onDisplayModeChange);

    return () => {
      cancelled = true;
      window.clearTimeout(installCheckTimer);
      window.clearTimeout(initialVersionCheckTimer);
      window.clearInterval(versionCheckInterval);
      clearUpdateReminder();
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener(INSTALL_PROMPT_CAPTURED_EVENT, applyCapturedInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      if (serviceWorkerSupported) {
        navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      }
      if (media.removeEventListener) media.removeEventListener("change", onDisplayModeChange);
      else media.removeListener?.(onDisplayModeChange);
      removeUpdateListener?.();
    };
  }, [checkForAppUpdate, clearUpdateReminder, showUpdateAvailable]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (artistPromptSuppressed) {
      setVisible(false);
      return;
    }
    if (isStandaloneMode()) return;

    const brandedArtistPage = Boolean(artistInstallBrand);
    const artistPage = brandedArtistPage || isDjCarlosExperience(pathname);
    const artistKey = artistInstallBrand?.slug.toLocaleLowerCase("en-US") ?? "";
    const dismissKey = brandedArtistPage
      ? `${ARTIST_DISMISS_KEY_PREFIX}${artistKey}`
      : artistPage
        ? DJ_CARLOS_DISMISS_KEY
        : DISMISS_KEY;
    const sessionPromptKey = brandedArtistPage
      ? `${ARTIST_SESSION_PROMPT_KEY_PREFIX}${artistKey}`
      : DJ_CARLOS_SESSION_PROMPT_KEY;
    if (
      recentlyDismissed(dismissKey) ||
      (artistPage && alreadyShownThisSession(sessionPromptKey))
    ) {
      return;
    }

    if (artistPage) {
      markShownThisSession(sessionPromptKey);
    }

    const delay = artistPage
      ? ARTIST_INSTALL_INSTRUCTION_DELAY_MS
      : INSTALL_INSTRUCTION_DELAY_MS;
    const instructionTimer = window.setTimeout(() => {
      if (!recentlyDismissed(dismissKey) && !isStandaloneMode()) {
        setVisible(true);
      }
    }, delay);

    return () => window.clearTimeout(instructionTimer);
  }, [artistInstallBrand, artistPromptSuppressed, pathname]);

  const dismissInstructions = useCallback(() => {
    const artistKey = artistInstallBrand?.slug.toLocaleLowerCase("en-US");
    const dismissKey = artistKey
      ? `${ARTIST_DISMISS_KEY_PREFIX}${artistKey}`
      : isDjCarlosExperience(pathname)
        ? DJ_CARLOS_DISMISS_KEY
        : DISMISS_KEY;
    markDismissed(dismissKey, true);
    setVisible(false);
  }, [artistInstallBrand, pathname]);

  const hideInstructionsForSession = useCallback(() => {
    setVisible(false);
  }, []);

  const dismissUpdate = useCallback(() => {
    setUpdateAvailable(false);
    clearUpdateReminder();
    updateReminderTimerRef.current = window.setTimeout(() => {
      setUpdateAvailable(true);
      updateReminderTimerRef.current = null;
    }, UPDATE_REMINDER_MS);
  }, [clearUpdateReminder]);

  const refreshApp = useCallback(() => {
    clearUpdateReminder();
    setRefreshing(true);
    void (async () => {
      try {
        if ("serviceWorker" in navigator) {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(
            registrations.map(async (registration) => {
              await registration.update().catch(() => undefined);
              registration.waiting?.postMessage({ type: "SKIP_WAITING" });
            }),
          );
        }
        if ("caches" in window) {
          const keys = await window.caches.keys();
          await Promise.all(
            keys
              .filter((key) => key.startsWith("first-listen-pwa-"))
              .map((key) => window.caches.delete(key)),
          );
        }
      } finally {
        const updateUrl = new URL(window.location.href);
        updateUrl.searchParams.set(
          "app-update",
          updateVersionRef.current ?? String(Date.now()),
        );
        window.location.replace(updateUrl.toString());
      }
    })();
  }, [clearUpdateReminder]);

  const requestInstall = useCallback(async () => {
    if (installed || installingRef.current) return;
    const event = window.__firstListenInstallPromptEvent ?? promptEvent;
    if (!event) {
      setInstallPromptChecked(true);
      setVisible(true);
      return;
    }
    installingRef.current = true;
    setInstalling(true);
    window.__firstListenInstallPromptEvent = null;
    setPromptEvent(null);
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
        document.documentElement.dataset.pwaStandalone = "true";
      }
      setVisible(false);
    } catch {
      setInstallPromptChecked(true);
      setVisible(true);
    } finally {
      installingRef.current = false;
      setInstalling(false);
    }
  }, [installed, promptEvent]);

  const value = useMemo<PwaInstallContextValue>(
    () => ({
      androidDevice,
      artistInstallBrand,
      inAppBrowser,
      installPromptChecked,
      installed,
      installing,
      iosDevice,
      iosSafari,
      nativePromptAvailable: Boolean(promptEvent),
      officialSmartTv,
      refreshing,
      updateAvailable,
      requestInstall,
      registerArtistInstallBrand,
      dismissInstructions,
      hideInstructionsForSession,
      dismissUpdate,
      refreshApp,
    }),
    [
      androidDevice,
      artistInstallBrand,
      dismissInstructions,
      dismissUpdate,
      hideInstructionsForSession,
      inAppBrowser,
      installPromptChecked,
      installed,
      installing,
      iosDevice,
      iosSafari,
      officialSmartTv,
      promptEvent,
      refreshApp,
      refreshing,
      registerArtistInstallBrand,
      requestInstall,
      updateAvailable,
    ],
  );

  return (
    <PwaInstallContext.Provider value={value}>
      {children}
      <PwaInstallPrompt visible={visible && !artistPromptSuppressed} />
      <PwaUpdatePrompt visible={updateAvailable && !updatePromptSuppressed} />
    </PwaInstallContext.Provider>
  );
}

export function usePwaInstall() {
  const value = useContext(PwaInstallContext);
  if (!value) {
    throw new Error("PwaInstall components must be used inside PwaInstallProvider.");
  }
  return value;
}

export function ArtistPwaInstallBrand({
  accentColor,
  logoUrl,
  name,
  slug,
}: ArtistInstallBrand) {
  const { registerArtistInstallBrand } = usePwaInstall();

  useEffect(() => {
    registerArtistInstallBrand({ accentColor, logoUrl, name, slug });
    return () => registerArtistInstallBrand(null);
  }, [accentColor, logoUrl, name, registerArtistInstallBrand, slug]);

  return null;
}

export function PwaInstallButton({
  className = "pwa-header-install-button",
  compact = false,
  iconOnly = false,
  label,
  locale = "en",
  onAfterRequest,
}: {
  className?: string;
  compact?: boolean;
  iconOnly?: boolean;
  label?: string;
  locale?: InterfaceLocale;
  onAfterRequest?: () => void;
}) {
  const {
    artistInstallBrand,
    installed,
    installPromptChecked,
    installing,
    nativePromptAvailable,
    officialSmartTv,
    requestInstall,
  } =
    usePwaInstall();
  const pathname = usePathname();
  if (installed) return null;
  if (officialSmartTv && !nativePromptAvailable) {
    return (
      <Link aria-label="Versión Smart TV" className={className} href="/tv" onClick={onAfterRequest} prefetch={false}>
        <Smartphone size={compact ? 15 : 16} aria-hidden="true" />
        {!iconOnly && <span>Versión Smart TV</span>}
      </Link>
    );
  }

  const spanish = locale === "es" || isDjCarlosExperience(pathname) || Boolean(artistInstallBrand);
  const manualInstallMode = installPromptChecked && !nativePromptAvailable;
  const baseLabel = label ?? (spanish ? "Instalar First Listen" : "Install First Listen");
  const buttonLabel =
    manualInstallMode
      ? spanish
        ? "Ver pasos"
        : "How to install"
      : baseLabel;
  const hint = nativePromptAvailable
    ? spanish
      ? "Abrir instalación de la app"
      : "Open app install prompt"
    : manualInstallMode
      ? spanish
        ? "Ver pasos para instalar este acceso directo"
        : "Show steps to install this shortcut"
    : spanish
      ? "Mostrar instrucciones para instalar"
      : "Show install instructions";

  return (
    <button
      aria-label={buttonLabel}
      className={className}
      disabled={installing}
      onClick={() => {
        void requestInstall();
        onAfterRequest?.();
      }}
      title={hint}
      type="button"
    >
      <Smartphone size={compact ? 15 : 16} />
      {!iconOnly && (
        <span>
          {installing
            ? spanish
              ? "Instalando..."
              : "Installing..."
            : buttonLabel}
        </span>
      )}
    </button>
  );
}

function PwaInstallPrompt({ visible }: { visible: boolean }) {
  const {
    androidDevice,
    artistInstallBrand,
    dismissInstructions,
    hideInstructionsForSession,
    inAppBrowser,
    installPromptChecked,
    installed,
    installing,
    iosDevice,
    iosSafari,
    nativePromptAvailable,
    requestInstall,
  } = usePwaInstall();
  const [manualHelpVisible, setManualHelpVisible] = useState(false);
  const locale = useInterfaceLocale();
  const pathname = usePathname();
  const spanish = locale === "es" || isDjCarlosExperience(pathname) || Boolean(artistInstallBrand);
  const brand = installPromptBrandFor(pathname, spanish, artistInstallBrand);
  const manualInstallMode = installPromptChecked && !nativePromptAvailable;

  if (installed || !visible) return null;

  const chooseInstall = () => {
    if (nativePromptAvailable) {
      void requestInstall();
      return;
    }
    if (manualInstallMode && manualHelpVisible) {
      hideInstructionsForSession();
      return;
    }
    if (!manualInstallMode) {
      void requestInstall();
    }
    setManualHelpVisible(true);
  };

  const manualSteps = (() => {
    if (!spanish) {
      if (inAppBrowser) {
        return "Open this page in Safari, Chrome, or Edge. In-app browsers usually cannot install shortcuts.";
      }
      if (iosSafari) return "Tap Share, then Add to Home Screen.";
      if (iosDevice) return "Open this page in Safari, then tap Share and Add to Home Screen.";
      if (androidDevice) return "Open the browser menu and choose Install app or Add to Home screen.";
      return "Use the install icon in the browser address bar, or open the browser menu and choose Install app.";
    }
    if (inAppBrowser) {
      return "Abre esta pagina en Safari, Chrome o Edge. Los navegadores internos normalmente no permiten instalar accesos directos.";
    }
    if (iosSafari) return "Toca Compartir y luego Agregar a pantalla de inicio.";
    if (iosDevice) {
      return "Abre esta pagina en Safari. Luego toca Compartir y Agregar a pantalla de inicio.";
    }
    if (androidDevice) {
      return "Abre el menu del navegador y elige Instalar app o Agregar a pantalla de inicio.";
    }
    return "Usa el icono de instalar en la barra del navegador, o abre el menu del navegador y elige Instalar app.";
  })();

  const primaryLabel = (() => {
    if (installing) return spanish ? "Instalando..." : "Installing...";
    if (nativePromptAvailable) return brand.actionLabel;
    if (manualInstallMode && manualHelpVisible) return spanish ? "Entendido" : "Got it";
    return spanish ? "Ver pasos" : "Show steps";
  })();

  return (
    <aside className={brand.cardClassName} aria-live="polite" style={brand.style}>
      <div className="pwa-install-icon" aria-hidden="true">
        {brand.iconUrl ? (
          <Image alt="" height={40} src={brand.iconUrl} unoptimized width={40} />
        ) : (
          <Smartphone size={20} />
        )}
      </div>
      <div>
        <strong>{brand.title}</strong>
        {nativePromptAvailable ? (
          <span>{brand.nativeInstruction}</span>
        ) : manualInstallMode ? (
          <span>{manualSteps}</span>
        ) : iosSafari ? (
          <span>{brand.iosInstruction}</span>
        ) : (
          <span>{brand.manualInstruction}</span>
        )}
        {!nativePromptAvailable && manualHelpVisible && (
          <span>
            {spanish
              ? iosSafari
                ? "No se puede abrir el menu automaticamente en iPhone. Usa Compartir y Agregar a inicio."
                : "Si no aparece el boton Instalar, el navegador no dio permiso para abrirlo automaticamente."
              : iosSafari
                ? "The iPhone menu cannot be opened automatically. Use Share, then Add to Home Screen."
                : "If the Install button does not appear, this browser did not allow opening it automatically."}
          </span>
        )}
      </div>
      <div className="pwa-install-actions">
        <button
          className="pwa-install-primary"
          disabled={installing}
          onClick={chooseInstall}
          type="button"
        >
          <Download size={14} />{" "}
          {primaryLabel}
        </button>
        <button
          className="pwa-install-secondary"
          aria-label={
            spanish ? "No volver a mostrar este aviso" : "Do not show this prompt again"
          }
          onClick={dismissInstructions}
          type="button"
        >
          {spanish ? "No volver a mostrar" : "Do not show again"}
        </button>
      </div>
    </aside>
  );
}

function PwaUpdatePrompt({ visible }: { visible: boolean }) {
  const { refreshApp, refreshing } = usePwaInstall();

  if (!visible) return null;

  const officialSite = isOfficialArtistInstallHost();
  return (
    <div className={officialSite ? "pwa-update-backdrop " + officialStyles.update : "pwa-update-backdrop"}>
      <aside
        aria-live="assertive"
        aria-modal="true"
        className="pwa-update-card"
        role="alertdialog"
      >
        <div className="pwa-install-icon" aria-hidden="true">
          {officialSite ? <Image src={DJ_CARLOS_ICON_URL} width={48} height={48} alt="" /> : <Download size={20} />}
        </div>
        <div>
          <strong>{officialSite ? "Nueva versión de DJ Carlos Jimenez" : "🚀 FirstListen tiene una actualización"}</strong>
          <span>
            {officialSite ? "Actualiza la app para cargar los últimos cambios de tu página oficial." :
              "Instala la versión más reciente y sus recursos visuales. En Android, el icono de inicio puede tardar un poco más en cambiar."}
          </span>
        </div>
        <div className="pwa-update-actions">
          <button disabled={refreshing} onClick={refreshApp} type="button">
            {refreshing ? "Actualizando..." : officialSite ? "Actualizar DJ Carlos" : "Actualizar First Listen"}
          </button>
        </div>
      </aside>
    </div>
  );
}

import Image from "next/image";
import { DjCarlosLogoTrademark, DjCarlosRightsNotice } from "@/components/dj-carlos-commercial-brand";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  ChevronsDown,
  Clapperboard,
  ExternalLink,
  Globe2,
  Headphones,
} from "lucide-react";
import { FaAmazon } from "react-icons/fa";
import {
  SiApplemusic,
  SiFacebook,
  SiInstagram,
  SiSpotify,
  SiTiktok,
  SiYoutube,
  SiYoutubemusic,
} from "react-icons/si";
import type { CSSProperties, ReactNode } from "react";
import { VERSE_WIDE_SOUND_ICON, type ArtistPlatformLinks } from "@/lib/artist-link-hub";
import styles from "./artist-link-hub.module.css";

type HubLink = {
  actionLabel: string;
  brand: string;
  description?: string;
  href: string;
  icon: ReactNode;
  label: string;
  verified?: boolean;
  banner?: boolean;
};

function isHubLink(item: HubLink | null): item is HubLink {
  return item !== null;
}

function PlatformCard({ featured = false, item }: { featured?: boolean; item: HubLink }) {
  const internalBannerLink = item.banner && item.href.startsWith("/");
  return (
    <a
      className={[
        "artist-link-card",
        featured && "artist-link-card-featured",
        item.banner && styles.banner,
        item.brand === "versewidesound" && styles.verseWideSound,
      ].filter(Boolean).join(" ")}
      data-platform={item.brand}
      href={item.href}
      rel={internalBannerLink ? undefined : "noopener noreferrer external"}
      target={internalBannerLink ? undefined : "_blank"}
    >
      <span className="artist-link-card-icon">{item.icon}</span>
      <span className="artist-link-card-copy">
        <strong>
          {item.label}
          {item.verified && (
            <span className="artist-link-verified" title="Página verificada por Meta">
              <BadgeCheck aria-hidden="true" size={18} /> Verificada por Meta
            </span>
          )}
        </strong>
        {item.description && <small>{item.description}</small>}
      </span>
      <span className="artist-link-card-action">
        <span className="artist-link-card-action-label">{item.actionLabel}</span>
        <ArrowUpRight aria-hidden="true" size={17} />
      </span>
    </a>
  );
}

function LinkGroup({
  description,
  eyebrow,
  featured = false,
  items,
  title,
}: {
  description: string;
  eyebrow: string;
  featured?: boolean;
  items: HubLink[];
  title: string;
}) {
  if (!items.length) return null;
  return (
    <section className="artist-link-group">
      <header>
        <span>{eyebrow}</span>
        <h3>{title}</h3>
        <p>{description}</p>
      </header>
      <div className={`artist-link-hub-grid${featured ? " artist-link-hub-grid-featured" : ""}`}>
        {items.map((item) => (
          <PlatformCard featured={featured} item={item} key={`${item.label}-${item.href}`} />
        ))}
      </div>
    </section>
  );
}

export function ArtistLinkHub({
  accentColor,
  artistLogoUrl,
  artistUrl,
  artistWebsiteBanner,
  links,
  showFirstListen = true,
}: {
  accentColor?: string;
  artistLogoUrl?: string;
  artistUrl: string;
  artistWebsiteBanner?: string;
  links: ArtistPlatformLinks;
  showFirstListen?: boolean;
}) {
  const facebookCommunityMessage = links.facebookCommunityMessage?.trim();
  const facebookItems: HubLink[] = links.facebook ? [{
    actionLabel: "Visitar página",
    brand: "facebook",
    description: facebookCommunityMessage === "Únete a mis más de 47 mil seguidores."
      ? "Únete a mis más de 47 mil seguidores y contando."
      : facebookCommunityMessage || "Únete a mis más de 47 mil seguidores y contando.",
    href: links.facebook,
    icon: <SiFacebook aria-hidden="true" />,
    label: "Facebook",
    verified: links.facebookVerified,
  }] : [];
  const musicCandidates: Array<HubLink | null> = [
    links.youtubeMusic ? {
      actionLabel: "Escuchar",
      brand: "youtube-music",
      href: links.youtubeMusic,
      icon: <SiYoutubemusic aria-hidden="true" />,
      label: "YouTube Music",
    } : null,
    links.verseWideSound ? {
      actionLabel: "Escuchar",
      brand: "versewidesound",
      href: links.verseWideSound,
      icon: <Image alt="" height={216} src={VERSE_WIDE_SOUND_ICON} unoptimized width={324} />,
      label: "VerseWideSound",
    } : null,
    links.appleMusic ? {
      actionLabel: "Escuchar",
      brand: "apple-music",
      href: links.appleMusic,
      icon: <SiApplemusic aria-hidden="true" />,
      label: "Apple Music",
    } : null,
    links.spotify ? {
      actionLabel: "Escuchar",
      brand: "spotify",
      href: links.spotify,
      icon: <SiSpotify aria-hidden="true" />,
      label: "Spotify",
    } : null,
    links.amazonMusic ? {
      actionLabel: "Escuchar",
      brand: "amazon-music",
      href: links.amazonMusic,
      icon: <FaAmazon aria-hidden="true" />,
      label: "Amazon Music",
    } : null,
  ];
  const musicItems = musicCandidates.filter(isHubLink);
  const officialItems: HubLink[] = [
    {
      actionLabel: "Abrir página",
      brand: "artist",
      banner: Boolean(artistWebsiteBanner),
      description: "Álbumes, videos, adelantos exclusivos y nuevos proyectos.",
      href: artistUrl,
      icon: artistWebsiteBanner ? (
        <Image alt="" height={312} src={artistWebsiteBanner} unoptimized width={936} />
      ) : artistLogoUrl ? (
        <Image alt="" height={140} src={artistLogoUrl} unoptimized width={210} />
      ) : <Globe2 aria-hidden="true" />,
      label: "Página oficial",
    },
    ...(links.website ? [{
      actionLabel: "Visitar sitio",
      brand: "website",
      description: "Visita mi sitio web personal.",
      href: links.website,
      icon: <Globe2 aria-hidden="true" />,
      label: "Sitio web",
    }] : []),
  ];
  const socialCandidates: Array<HubLink | null> = [
    links.youtube ? {
      actionLabel: "Ver perfil",
      brand: "youtube",
      href: links.youtube,
      icon: <SiYoutube aria-hidden="true" />,
      label: "YouTube",
    } : null,
    links.tiktok ? {
      actionLabel: "Ver perfil",
      brand: "tiktok",
      href: links.tiktok,
      icon: <SiTiktok aria-hidden="true" />,
      label: "TikTok",
    } : null,
    links.instagram ? {
      actionLabel: "Ver perfil",
      brand: "instagram",
      href: links.instagram,
      icon: <SiInstagram aria-hidden="true" />,
      label: "Instagram",
    } : null,
    links.lemon8 ? {
      actionLabel: "Ver perfil",
      brand: "lemon8",
      href: links.lemon8,
      icon: <b className="artist-link-monogram" aria-hidden="true">L8</b>,
      label: "Lemon8",
    } : null,
    links.clapper ? {
      actionLabel: "Ver perfil",
      brand: "clapper",
      href: links.clapper,
      icon: <Clapperboard aria-hidden="true" />,
      label: "Clapper",
    } : null,
  ];
  const socialItems = socialCandidates.filter(isHubLink);
  const customItems: HubLink[] = links.custom.map((link) => ({
      actionLabel: "Abrir",
      brand: "custom",
      href: link.url,
      icon: <ExternalLink aria-hidden="true" />,
      label: link.label,
    }));
  const firstListenItems: HubLink[] = [{
    actionLabel: "Explorar",
    brand: "firstlisten",
    description: "Descubre música nueva, escucha artistas independientes y comparte tus enlaces musicales.",
    href: "https://www.firstlisten.net",
    icon: <Image alt="" height={180} priority src="/brand/first-listen-link-logo.png" unoptimized width={540} />,
    label: "FirstListen",
  }];
  const style = accentColor
    ? { "--artist-link-accent": accentColor } as CSSProperties
    : undefined;

  return (
    <section className="artist-link-hub" id="escucha" style={style}>
      <div className="artist-link-hub-heading">
        <span>ENLACES OFICIALES</span>
        <h2>Todo mi contenido en un solo lugar</h2>
        <p>Elige dónde seguirme, escuchar mi música o conocer mis nuevos proyectos.</p>
      </div>
      <div className="artist-link-hub-sections" id="enlaces-oficiales">
        <LinkGroup
          description="Noticias, estrenos y comunicación directa con mi comunidad."
          eyebrow="COMUNIDAD PRINCIPAL"
          featured
          items={facebookItems}
          title="Acompáñame en Facebook"
        />
        <LinkGroup
          description="La música se abre directamente en el servicio que ya utilizas."
          eyebrow="MÚSICA"
          items={musicItems}
          title="Escucha mi música en tu plataforma favorita"
        />
        <LinkGroup
          description="Encuentra toda mi música y contenido organizado en mi espacio oficial."
          eyebrow="MI ESPACIO OFICIAL"
          featured
          items={officialItems}
          title="Conoce mi página oficial"
        />
        <LinkGroup
          description="Videos, novedades y contenido publicado en mis perfiles oficiales."
          eyebrow="VIDEOS Y REDES"
          items={socialItems}
          title="Sígueme en otras plataformas"
        />
        <LinkGroup
          description="Más sitios oficiales donde puedes encontrar mi contenido."
          eyebrow="MÁS ENLACES"
          items={customItems}
          title="Otras plataformas"
        />
        {showFirstListen && (
          <LinkGroup
            description="Un espacio para descubrir música nueva y apoyar a creadores independientes."
            eyebrow="DESCUBRE Y CONECTA"
            featured
            items={firstListenItems}
            title="Explora FirstListen"
          />
        )}
      </div>
    </section>
  );
}

export function ArtistLinkHubPage({
  accentColor,
  artistLogoUrl,
  artistName,
  artistPortraitUrl,
  artistUrl,
  artistWebsiteBanner,
  heroDecoration,
  heroNotice,
  pageClassName,
  pageDecoration,
  generalLogoUrl = artistLogoUrl,
  links,
  officialSite = false,
}: {
  accentColor?: string;
  artistLogoUrl?: string;
  artistName: string;
  artistPortraitUrl?: string;
  artistUrl: string;
  artistWebsiteBanner?: string;
  heroDecoration?: ReactNode;
  heroNotice?: ReactNode;
  pageClassName?: string;
  pageDecoration?: ReactNode;
  generalLogoUrl?: string;
  links: ArtistPlatformLinks;
  officialSite?: boolean;
}) {
  const style = accentColor
    ? { "--artist-link-accent": accentColor } as CSSProperties
    : undefined;

  return (
    <main className={pageClassName ? `artist-link-page ${pageClassName}` : "artist-link-page"} style={style}>
      {pageDecoration}
      <header className="artist-link-page-topbar">
        <Link href={artistUrl}><ArrowLeft size={17} /> Página del artista</Link>
        <span>{officialSite ? artistName : "FIRST LISTEN"}</span>
        {!officialSite && <Link href="/paginas-de-artistas">Artistas</Link>}
      </header>
      <section className={`artist-link-page-hero${artistLogoUrl ? " artist-link-page-hero-branded" : ""}`}>
        {heroDecoration}
        <div className="artist-link-page-copy">
          <span><Headphones size={15} /> CENTRO OFICIAL DE ENLACES</span>
          <h1 className={artistLogoUrl ? "artist-link-page-title-sr-only" : undefined}>{artistName}</h1>
          <p>{artistLogoUrl ? "Mis enlaces oficiales" : "Música, comunidad y plataformas oficiales en un solo lugar."}</p>
          {heroNotice}
          <a className="artist-link-scroll-cue artist-link-scroll-cue-desktop" href="#enlaces-oficiales">
            <span>Desliza para ver todos mis enlaces</span>
            <ChevronsDown aria-hidden="true" size={22} />
          </a>
        </div>
        <div className="artist-link-page-identity">
          {artistLogoUrl && (
            <div className="artist-link-page-logo">
              <Image alt="" fill priority sizes="(max-width: 720px) 55vw, 300px" src={artistLogoUrl} unoptimized />
              {officialSite && <DjCarlosLogoTrademark />}
            </div>
          )}
          {artistPortraitUrl && (
            <div className="artist-link-page-portrait">
              <Image alt="" fill priority sizes="(max-width: 720px) 34vw, 150px" src={artistPortraitUrl} unoptimized />
            </div>
          )}
          <p className="artist-link-page-mobile-title">Mis enlaces oficiales</p>
          <a className="artist-link-scroll-cue artist-link-scroll-cue-mobile" href="#enlaces-oficiales">
            <span>Desliza para ver todos mis enlaces</span>
            <ChevronsDown aria-hidden="true" size={22} />
          </a>
        </div>
      </section>
      <ArtistLinkHub
        accentColor={accentColor}
        artistLogoUrl={generalLogoUrl}
        artistUrl={artistUrl}
        artistWebsiteBanner={artistWebsiteBanner}
        links={links}
        showFirstListen={!officialSite}
      />
      <footer className="artist-link-page-footer">
        <p>Los enlaces abren los perfiles oficiales del artista en cada plataforma.</p>
        <Link href={artistUrl}>Volver a la página completa</Link>
        {officialSite && <DjCarlosRightsNotice />}
      </footer>
    </main>
  );
}

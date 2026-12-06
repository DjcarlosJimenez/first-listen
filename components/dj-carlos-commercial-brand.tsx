import {
  djCarlosCommercialIdentity,
  djCarlosCopyrightYear,
} from "@/lib/dj-carlos-commercial-identity";
import styles from "./dj-carlos-commercial-brand.module.css";

export function DjCarlosLogoTrademark({ tv = false }: { tv?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={tv ? `${styles.logoMark} ${styles.tvMark}` : styles.logoMark}
      data-dj-logo-trademark
    >
      {djCarlosCommercialIdentity.symbol}
    </span>
  );
}

export function DjCarlosRightsNotice() {
  const { artist, composer, signature, owner } = djCarlosCommercialIdentity;
  return (
    <div className={styles.notice} data-dj-rights-notice lang="es">
      <p>{artist}, {composer} y {signature} son distintivos comerciales reivindicados por {owner}.</p>
      <p>© {djCarlosCopyrightYear()} {owner}. Todos los derechos reservados.</p>
    </div>
  );
}

import styles from "./dj-carlos-season-preview.module.css";

export function DjCarlosSnowfall({ tv = false }: { tv?: boolean }) {
  return (
    <div aria-hidden="true" className={styles.snowfall} data-dj-snow={tv ? "tv" : "page"}>
      {tv ? <div className={styles.tvSnow} /> : (
        <>
          <div className={styles.nearSnow} />
          <div className={styles.farSnow} />
          <div className={styles.distantSnow} />
        </>
      )}
    </div>
  );
}

import type { CSSProperties } from "react";
import styles from "./dj-carlos-season-preview.module.css";

const bulbColors = ["#ffbb60", "#ff627d", "#8df4e2", "#9bdcff", "#ffd89a"];

export function DjCarlosChristmasSky() {
  return (
    <div aria-hidden="true" className={styles.christmasSky} data-dj-christmas-sky>
      {[-2, 32.5, 67].map((start, stringIndex) => (
        <div
          className={styles.lightString}
          key={start}
          style={{ "--string-start": start + "%" } as CSSProperties}
        >
          {Array.from({ length: 13 }, (_, index) => {
            const position = (index + 1) / 14;
            return (
              <span
                className={styles.lightBulb}
                key={index}
                style={{
                  "--bulb-position": position * 100 + "%",
                  "--drop": Math.sqrt(1 - (2 * position - 1) ** 2),
                  "--glow-delay": -(index * 0.7 + stringIndex * 1.1) + "s",
                  color: bulbColors[(index + stringIndex) % bulbColors.length],
                } as CSSProperties}
              />
            );
          })}
        </div>
      ))}
      {[
        { left: "13%", top: "24%", delay: "0.4s" },
        { left: "63%", top: "15%", delay: "4.3s" },
        { left: "39%", top: "20%", delay: "8.6s" },
      ].map(({ left, top, delay }) => (
        <span
          className={styles.meteor}
          key={left}
          style={{
            "--meteor-left": left,
            "--meteor-top": top,
            "--meteor-delay": delay,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

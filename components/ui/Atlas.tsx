import { useId, type RefObject } from "react";
import { coverSeal, lunarDial, emblemSrc } from "@/lib/branding";
import type { MapPoint } from "@/lib/archive";

import styles from "./Atlas.module.css";

// Each leaf shows a slice of the same printed sheet, including its torn edges.
function Paper({ cover = false }: { cover?: boolean }) {
  const clip = useId();
  const { cx, cy, r } = cover ? coverSeal : lunarDial;
  const width = cover ? 333 : 1000;
  return (
    <>
      <image
        href="/images/atlas-paper.webp"
        width={width}
        height="760"
        preserveAspectRatio="none"
      />
      <image
        href={cover ? "/images/atlas-cover.svg" : "/images/chamber.svg"}
        width={width}
        height="760"
        style={{ mixBlendMode: "multiply" }}
      />
      <image
        href="/models/recstacy.svg"
        x={cover ? 40 : 77}
        y={cover ? 203 : 46}
        width={cover ? 253 : 270}
        height={cover ? 95 : 101}
        opacity=".84"
      />
      <defs>
        <clipPath id={clip}>
          <circle cx={cx} cy={cy} r={r} />
        </clipPath>
      </defs>
      <image
        href={emblemSrc}
        x={cx - r}
        y={cy - r}
        width={2 * r}
        height={2 * r}
        clipPath={`url(#${clip})`}
      />
    </>
  );
}

function Fold({ side }: { side: "left" | "right" }) {
  const left = side === "left";
  const panel = (index: number, span = 1) => (
    <div className={styles.face}>
      <svg viewBox={`${(index * 1000) / 6} 0 ${(1000 * span) / 6} 760`} preserveAspectRatio="none">
        <Paper />
      </svg>
    </div>
  );
  return (
    <div className={`${styles.leaf} ${styles[side]}`}>
      {panel(left ? 1 : 4)}
      <div className={styles.reverse}>
        <svg viewBox={`${left ? 0 : 166.5} 0 166.5 760`} preserveAspectRatio="none">
          <Paper cover />
        </svg>
      </div>
      <div className={`${styles.leaf} ${styles.outer}`}>
        {panel(left ? 0.5 : 5, 0.5)}
        <div className={styles.reverse} />
        <div className={`${styles.leaf} ${styles.edge}`}>
          {panel(left ? 0 : 5.5, 0.5)}
          <div className={styles.reverse} />
        </div>
      </div>
    </div>
  );
}

export default function Atlas({
  route,
  plan,
}: {
  route: MapPoint[];
  plan: RefObject<SVGSVGElement | null>;
}) {
  const last = route.at(-1);
  return (
    <div className={styles.stage}>
      <div className={styles.packet} aria-hidden="true">
        <div className={styles.center}>
          <svg viewBox="333.333 0 333.334 760" preserveAspectRatio="none">
            <Paper />
          </svg>
        </div>
        <Fold side="left" />
        <Fold side="right" />
        <div className={styles.seam} />
        <div className={styles.seal} />
      </div>
      <div className={styles.motes} aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${50 + (i % 2 ? 1 : -1) * (i % 7) * 5}%`,
              top: `${16 + ((i * 23) % 80)}%`,
              animationDelay: `${670 + (i % 7) * 145 + (i % 4) * 80}ms`,
              animationDuration: `${620 + (i % 5) * 94}ms`,
            }}
          />
        ))}
      </div>
      <svg
        ref={plan}
        viewBox="0 0 1000 760"
        className={`${styles.plan} block w-full`}
        role="img"
        aria-label="Chamber Atlas. The winged letter on the central desk opens Contact Us. The left shelf hourglass opens Itinerary and the right shelf lyre opens Events. The gate opens Sponsors, the book below the rose window opens About Us and the staff opens Artists. Ink footprints show your recent path."
      >
        <Paper />
        {route.slice(1).map(({ x, y }, i) => {
          const previous = route[i];
          const angle = (Math.atan2(y - previous.y, x - previous.x) * 180) / Math.PI + 90;
          return (
            <g
              key={i}
              transform={`translate(${previous.x} ${previous.y}) rotate(${angle}) scale(${i % 2 ? -1 : 1} 1)`}
              className="atlas-print"
              style={{ animationDelay: `${2460 + i * 75}ms` }}
              fill="#511f16"
            >
              <path d="M2 2Q-1-9 5-9Q11-8 8-2L7 2ZM2 4H7V7Q4 10 2 7Z" />
            </g>
          );
        })}
        {last && (
          <g transform={`translate(${last.x} ${last.y})`}>
            <circle r="17" fill="none" stroke="#76251b" strokeDasharray="2 3" strokeWidth="2" />
            <circle r="11" fill="#94251d" stroke="#fff2cc" strokeWidth="3" />
            <path d="M0 10V22" stroke="#76251b" strokeWidth="2" />
            <path d="M-39 21H39L31 35 39 49H-39L-31 35Z" fill="#76251b" stroke="#efcb91" />
            <text y="41" textAnchor="middle" fontFamily="serif" fontSize="20" fill="#fff2cc">
              You
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

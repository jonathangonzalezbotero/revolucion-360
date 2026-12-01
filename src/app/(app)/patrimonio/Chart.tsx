import { fill } from "@/i18n";
import { formatMoney, monthShort, type MoneyFormat } from "@/lib/engine";
import { type Chart as ChartGeo } from "./lib";
import s from "./patrimonio.module.css";

const W = 640, H = 220;

/** Tu patrimonio mes a mes: línea con puntos y etiquetas de mes. Solo se pinta con 2 o más meses (lo decide la página). */
export function Chart({ chart, fmt, locale, aria }: { chart: ChartGeo; fmt: MoneyFormat; locale: "es" | "en"; aria: string }) {
  const list = chart.dots.map((d) => `${monthShort(d.month, locale)} ${formatMoney(d.totalCents, fmt)}`).join(", ");
  return (
    <figure className={s.chart}>
      <div className={s.plot}>
        <svg role="img" aria-label={fill(aria, { list })} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
          <polygon points={chart.area} fill="var(--amarillo-suave)" opacity="0.7" />
          <polyline points={chart.line} fill="none" stroke="var(--tinta)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {chart.dots.map((d) => (
            <circle key={`${d.year}-${d.month}`} cx={d.x} cy={d.y} r={d.last ? 6 : 3} fill={d.last ? "var(--amarillo)" : "var(--blanco)"} stroke="var(--tinta)" strokeWidth={d.last ? 2 : 1.5} />
          ))}
        </svg>
      </div>
      <div className={s.labels} aria-hidden="true">
        {chart.dots.map((d) => <span key={`${d.year}-${d.month}`} data-last={d.last} style={{ left: `${(d.x / W) * 100}%` }}>{monthShort(d.month, locale)}</span>)}
      </div>
    </figure>
  );
}

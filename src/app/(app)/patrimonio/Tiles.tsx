import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";
import s from "./tiles.module.css";

export type Tile = { key: string; href: string; icon: IconName; title: string; text: string; state: "on" | "soon" };

/** Mosaico de accesos: lo usan /patrimonio y /flujo. Todo el mosaico es el enlace. */
export function Tiles({ tiles, label, soon }: { tiles: Tile[]; label: string; soon: string }) {
  return (
    <nav className={s.tiles} aria-label={label}>
      {tiles.map((x) => {
        const body = (
          <>
            {x.state === "on" ? <span className={s.arrow} aria-hidden="true">›</span> : null}
            <span className="icon-box"><Icon name={x.icon} size={19} /></span>
            <strong>{x.title}</strong>
            <span className={s.line}>{x.state === "soon" ? soon : x.text}</span>
          </>
        );
        return x.state === "on" ? <Link key={x.key} href={x.href} className={s.tile}>{body}</Link> : <div key={x.key} className={`${s.tile} ${s.soon}`}>{body}</div>;
      })}
    </nav>
  );
}

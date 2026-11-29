"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/utils";
import CurationReel, { type Shelf } from "@/app/ui/curation-reel";
import styles from "@/app/ui/curation-tiles.module.css";

export type Preview = { key: string; image: string };

/** Each kind's tile and covers keep one name across both layouts, so the browser
 *  can morph them: tiles shrink into the strip, the tapped covers fly into the reel. */
const tileName = (id: string) => `tile-${id}`;
const coverName = (id: string) => `cover-${id}`;

/** Three covers stacked straight: the first in front, two tucked behind. */
function Deck({
  id,
  covers,
  square,
  named,
}: {
  id: string;
  covers: Preview[];
  square?: boolean;
  /** Off for the open kind: the reel's covers carry these names then, and a
   *  name may only be on the page once or the transition is skipped. */
  named: boolean;
}) {
  return (
    <span className={cn(styles.deck, square && styles.squareDeck)}>
      {covers
        .slice(0, 3)
        .map((c, i) => (
          <span
            key={c.key}
            className={styles.card}
            style={
              named
                ? { viewTransitionName: `${coverName(id)}-${i}` }
                : undefined
            }
          >
            <Image src={c.image} alt="" fill sizes="140px" unoptimized />
          </span>
        ))
        .reverse()}
    </span>
  );
}

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** /curation: a tile per kind; tapping one opens its reel under a strip of the rest. */
export default function CurationTiles({
  shelves,
  previews,
}: {
  shelves: Shelf[];
  previews: Record<string, Preview[]>;
}) {
  const [open, setOpen] = useState<string | null>(null);

  const toggle = (id: string) => {
    const next = open === id ? null : id;
    const apply = () => flushSync(() => setOpen(next));
    if (!document.startViewTransition || reducedMotion()) apply();
    else document.startViewTransition(apply);
  };

  const shelf = shelves.find((s) => s.id === open);

  return (
    <div
      className={styles.stack}
      style={{ "--n": shelves.length } as CSSProperties}
    >
      <h1 className="sr-only">Curation</h1>
      <div className={open ? styles.strip : styles.tiles}>
        {shelves.map((s) => {
          const active = s.id === open;
          return (
            <button
              key={s.id}
              type="button"
              className={cn(styles.tile, active && styles.active)}
              style={{ viewTransitionName: tileName(s.id) }}
              aria-expanded={active}
              aria-controls={active ? "curation-panel" : undefined}
              onClick={() => toggle(s.id)}
            >
              <span className={styles.deckSlot} aria-hidden>
                <Deck
                  id={s.id}
                  covers={previews[s.id] ?? []}
                  square={s.square}
                  named={!active}
                />
              </span>
              <h2 className={styles.word}>{s.label}</h2>
            </button>
          );
        })}
      </div>

      {shelf && (
        <div id="curation-panel" className={styles.panel}>
          <CurationReel
            key={shelf.id}
            shelves={shelves}
            initial={shelf.id}
            lead={(previews[shelf.id] ?? []).map((p) => p.key)}
            morph={coverName(shelf.id)}
          />
        </div>
      )}
    </div>
  );
}

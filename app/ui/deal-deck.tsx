"use client";

import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import styles from "@/app/ui/deal-deck.module.css";

// A full pull moves the deck this far down; past LATCH of it, it deals.
const TRAVEL = 44;
const LATCH = 0.6;

// The deck nudges down once per page load, to show it can be pulled.
let hinted = false;

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The next hand, as a deck of its first three covers, drawn like the tiles' decks.
 * Pull it down like a slot-machine lever (or tap it, or press Enter/Space) and its
 * front card is dealt into the reel. --pull runs 0 (rest) to 1 (pulled); the CSS
 * moves the deck by it and eases it back.
 */
export default function DealDeck({
  covers,
  label,
  disabled,
  dealing,
  onPull,
  className,
}: {
  covers: { key: string; image: string }[];
  label: string;
  disabled?: boolean;
  /** True while the roll runs: the front card is out on the table. */
  dealing?: boolean;
  onPull: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ y: number; moved: boolean } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || hinted || reducedMotion()) return;
    hinted = true;
    el.classList.add(styles.hint);
    const done = () => el.classList.remove(styles.hint);
    el.addEventListener("animationend", done, { once: true });
  }, []);

  const set = (p: number, ease?: "yank" | "spring") => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove(styles.yank, styles.spring, styles.hint);
    if (ease) el.classList.add(styles[ease]);
    el.style.setProperty("--pull", String(p));
  };

  const pull = () => {
    set(1, "yank");
    navigator.vibrate?.(12);
    setTimeout(() => set(0, "spring"), 160);
    onPull();
  };

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    set(0);
    drag.current = { y: e.clientY, moved: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dy = e.clientY - drag.current.y;
    if (Math.abs(dy) > 4) drag.current.moved = true;
    const p = Math.max(0, Math.min(1, dy / TRAVEL));
    set(p);
    if (p > LATCH) {
      drag.current = null;
      pull();
    }
  };

  const onPointerUp = () => {
    if (!drag.current) return;
    const tap = !drag.current.moved;
    drag.current = null;
    if (tap) pull();
    else set(0, "spring");
  };

  const onPointerCancel = () => {
    if (!drag.current) return;
    drag.current = null;
    set(0, "spring");
  };

  // Pointers are handled above; this is the keyboard (its clicks have detail 0).
  const onClick = (e: React.MouseEvent) => {
    if (e.detail === 0 && !disabled) pull();
  };

  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      disabled={disabled}
      className={cn(styles.deck, dealing && styles.dealing, className)}
      style={{ "--travel": `${TRAVEL}px` } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={onClick}
    >
      {covers
        .slice(0, 3)
        .map((c) => (
          <span key={c.key} className={styles.card}>
            <Image
              src={c.image}
              alt=""
              fill
              sizes="80px"
              unoptimized
              draggable={false}
            />
          </span>
        ))
        .reverse()}
    </button>
  );
}

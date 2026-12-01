"use client";

import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import styles from "@/app/ui/deal-deck.module.css";

// A full pull moves the deck this far down; past LATCH of it, it deals.
const TRAVEL = 44;
const LATCH = 0.6;

// Until it's first pulled, the deck beckons: a tug down with its front card leaning
// toward the reel. First after FIRST ms, then every EVERY ms, at most BECKONS times
// per page load.
const FIRST = 1600;
const EVERY = 7000;
const BECKONS = 4;
let beckoned = 0;
let used = false;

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
    if (!el || reducedMotion()) return;
    let timer = 0;
    const done = (e: AnimationEvent) => {
      if (e.target === el) el.classList.remove(styles.beckon);
    };
    const beckon = () => {
      if (used || beckoned >= BECKONS) return;
      // Not while it's being held or the reel is rolling.
      if (!drag.current && !el.disabled) {
        beckoned++;
        el.classList.add(styles.beckon);
      }
      timer = window.setTimeout(beckon, EVERY);
    };
    el.addEventListener("animationend", done);
    timer = window.setTimeout(beckon, beckoned ? EVERY : FIRST);
    return () => {
      clearTimeout(timer);
      el.removeEventListener("animationend", done);
    };
  }, []);

  const set = (p: number, ease?: "yank" | "spring") => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove(styles.yank, styles.spring, styles.beckon);
    if (ease) el.classList.add(styles[ease]);
    el.style.setProperty("--pull", String(p));
  };

  const pull = () => {
    used = true;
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
      {/* Says what a pull does: new songs. It turns with each beckon and while the
          reel rolls. First, so the cards' :nth-last-child rules still count them. */}
      <span className={styles.badge} aria-hidden>
        <svg viewBox="0 0 24 24">
          <path d="M20 12a8 8 0 1 1-8-8c2.24 0 4.38.89 5.99 2.43L20 8.5" />
          <path d="M20 4v4.5h-4.5" />
        </svg>
      </span>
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

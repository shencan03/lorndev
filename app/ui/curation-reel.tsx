"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { cn } from "@/lib/utils";
import { shuffled } from "@/app/lib/shuffle";
import { unpackSong, type PackedSong } from "@/app/lib/ytmusic/songArt";
import DealDeck from "@/app/ui/deal-deck";
import styles from "@/app/ui/curation-reel.module.css";

export type CurationItem = {
  key: string;
  title: string;
  /** e.g. "Movie, 1999" or "Song by Sade" */
  meta: string;
  href: string;
  image: string;
};

export type Shelf = {
  id: string;
  label: string;
  /** Album art is square; everything else is a 2:3 poster. */
  square?: boolean;
  /** Show at most this many per visit; omit to show all. */
  max?: number;
} & ({ items: CurationItem[] } | { songs: PackedSong[] });

const pickFrom = (shelf: Shelf): CurationItem[] =>
  "songs" in shelf
    ? shuffled(shelf.songs)
        .slice(0, shelf.max ?? shelf.songs.length)
        .map(unpackSong)
    : shuffled(shelf.items).slice(0, shelf.max ?? shelf.items.length);

// Covers sit this many slots in on load, so there's something on both sides.
const START = 2;
const PLACEHOLDERS = 7;

// The pages are static, so the shuffle happens in the browser: the server snapshot is
// null (placeholders), and the client snapshot is computed once per page load.
let picks: Record<string, CurationItem[]> | null = null;
const subscribe = () => () => {};
// The next hand per shelf, dealt in the browser like picks; the deck shows its first
// three, and a pull lays it out.
const hands: Record<string, CurationItem[]> = {};

// The row nudges once per page load to show that it scrolls.
let hinted = false;

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// A pull rolls the centred cover and this many either side, like a slot machine's
// windows; covers further out swap unseen.
const SPAN = 2;
// Blurred covers each window runs through before it lands.
const BLUR = 6;
// The leftmost window stops after BASE ms, each next one STAGGER ms later.
const BASE = 900;
const STAGGER = 150;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const preload = (src: string) =>
  new Promise<void>((resolve) => {
    const img = new window.Image();
    img.onload = img.onerror = () => resolve();
    img.src = src;
  });

/** A roll in progress: each window's column of covers, top to bottom, ending on the
 *  cover it leaves. It runs down until the second one (the new cover) sits in view. */
type Roll = { next: CurationItem[]; columns: Map<number, string[]> };

type Rgb = [number, number, number];

// Average color of a cover, weighted toward saturated pixels and brightened so the
// glow reads on plum black. Sampled from a 32px copy served by Next's image optimizer:
// it's same-origin, so the canvas isn't tainted. (Loading the covers themselves with
// crossOrigin breaks them: TMDB omits CORS headers on plain requests and the browser
// reuses that cached response.)
const glowCache = new Map<string, Promise<Rgb | null>>();
function glowOf(src: string): Promise<Rgb | null> {
  let glow = glowCache.get(src);
  if (!glow) {
    glow = new Promise((resolve) => {
      const img = new window.Image();
      img.onload = () => resolve(averageColor(img));
      img.onerror = () => resolve(null);
      img.src = `/_next/image?url=${encodeURIComponent(src)}&w=32&q=75`;
    });
    glowCache.set(src, glow);
  }
  return glow;
}

function averageColor(img: HTMLImageElement): Rgb | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 12;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, 12, 12);
    const data = ctx.getImageData(0, 0, 12, 12).data;
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let i = 0; i < data.length; i += 4) {
      const w =
        Math.max(data[i], data[i + 1], data[i + 2]) -
        Math.min(data[i], data[i + 1], data[i + 2]) +
        8;
      r += data[i] * w;
      g += data[i + 1] * w;
      b += data[i + 2] * w;
      n += w;
    }
    const k = Math.min(255 / Math.max(r / n, g / n, b / n, 1), 2.2);
    return [
      Math.round((r / n) * k),
      Math.round((g / n) * k),
      Math.round((b / n) * k),
    ];
  } catch {
    return null;
  }
}

export default function CurationReel({
  shelves,
  initial,
  lead,
  morph,
}: {
  shelves: Shelf[];
  initial: string;
  /** Item keys to open on: the first is centred, the rest follow to its right. */
  lead?: string[];
  /** view-transition-name prefix for the lead covers, so they can morph in. */
  morph?: string;
}) {
  const picked = useSyncExternalStore(
    subscribe,
    () =>
      (picks ??= Object.fromEntries(
        shelves.map((shelf) => [shelf.id, pickFrom(shelf)]),
      )),
    () => null,
  );

  const shelf = shelves.find((s) => s.id === initial) ?? shelves[0];
  const base = picked?.[shelf.id] ?? null;
  const leadKey = lead?.join("\n") ?? "";
  const items = useMemo(() => {
    if (!base || !leadKey) return base;
    const keys = leadKey.split("\n");
    const all = "songs" in shelf ? shelf.songs.map(unpackSong) : shelf.items;
    const front = keys
      .map((k) => all.find((item) => item.key === k))
      .filter((item) => item !== undefined);
    const rest = base.filter((item) => !keys.includes(item.key));
    const at = Math.min(START, rest.length);
    return [...rest.slice(0, at), ...front, ...rest.slice(at)];
  }, [base, leadKey, shelf]);
  const leadKeys = leadKey ? leadKey.split("\n") : [];

  // The lever deals a fresh set; until then the reel shows the page-load pick.
  const [rolled, setRolled] = useState<CurationItem[] | null>(null);
  const shown = rolled ?? items;
  const [roll, setRoll] = useState<Roll | null>(null);
  const [faded, setFaded] = useState(false);
  const rolling = useRef(false);
  // After a pull the reel stays where it was rather than going back to START.
  const landAt = useRef<number | null>(null);
  const total = "songs" in shelf ? shelf.songs.length : shelf.items.length;
  const canPull = shelf.max !== undefined && total > shelf.max;
  const firstHand = useSyncExternalStore(
    subscribe,
    () => (canPull ? (hands[shelf.id] ??= pickFrom(shelf)) : null),
    () => null,
  );
  const [dealt, setDealt] = useState<CurationItem[] | null>(null);
  const hand = dealt ?? firstHand;

  const roomRef = useRef<HTMLDivElement>(null);
  const reelRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(START);
  const currentRef = useRef(START);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const dragged = useRef(false);

  const slots = () =>
    Array.from(reelRef.current?.children ?? []) as HTMLElement[];

  // Scale, color and lift each cover by its distance from the centre, and track
  // which one is centred. Writes CSS variables directly: this runs every frame.
  const paint = useCallback(() => {
    const reel = reelRef.current;
    if (!reel) return;
    const mid = reel.scrollLeft + reel.clientWidth / 2;
    let best = 0;
    let bestDistance = Infinity;
    slots().forEach((slot, i) => {
      const distance =
        Math.abs(slot.offsetLeft + slot.offsetWidth / 2 - mid) /
        slot.offsetWidth;
      slot.style.setProperty("--t", Math.max(0, 1 - distance).toFixed(3));
      if (distance < bestDistance) {
        bestDistance = distance;
        best = i;
      }
    });
    if (best !== currentRef.current) {
      currentRef.current = best;
      setCurrent(best);
    }
  }, []);

  const centerOn = useCallback((index: number, smooth = true) => {
    const reel = reelRef.current;
    const all = slots();
    const slot = all[Math.max(0, Math.min(index, all.length - 1))];
    if (!reel || !slot) return;
    reel.scrollTo({
      left: slot.offsetLeft + slot.offsetWidth / 2 - reel.clientWidth / 2,
      behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto",
    });
  }, []);

  // Open each shelf a couple of covers in (after a pull, stay put).
  useLayoutEffect(() => {
    if (!shown) return;
    const start = Math.min(landAt.current ?? START, shown.length - 1);
    landAt.current = null;
    currentRef.current = -1;
    centerOn(start, false);
    paint();
  }, [shown, centerOn, paint]);

  // The first time real covers appear, nudge the row once.
  useEffect(() => {
    const reel = reelRef.current;
    if (!items || hinted || !reel || prefersReducedMotion()) return;
    hinted = true;
    reel.classList.add(styles.hint);
    const done = () => reel.classList.remove(styles.hint);
    reel.addEventListener("animationend", done, { once: true });
  }, [items]);

  useEffect(() => {
    const reel = reelRef.current;
    if (!reel) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    };
    const onResize = () => {
      centerOn(currentRef.current, false);
      paint();
    };
    // A plain vertical wheel moves the reel too, until it reaches either end.
    const onWheel = (e: WheelEvent) => {
      if (rolling.current) return e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const max = reel.scrollWidth - reel.clientWidth;
      if (
        (e.deltaY < 0 && reel.scrollLeft <= 0) ||
        (e.deltaY > 0 && reel.scrollLeft >= max - 1)
      )
        return;
      e.preventDefault();
      reel.scrollLeft += e.deltaY;
    };
    reel.addEventListener("scroll", onScroll, { passive: true });
    reel.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      reel.removeEventListener("scroll", onScroll);
      reel.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
    };
  }, [paint, centerOn]);

  // Light the room with the centred cover's color.
  useEffect(() => {
    const src = shown?.[current]?.image;
    if (!src) return;
    let stale = false;
    glowOf(src).then((glow) => {
      const room = roomRef.current;
      if (stale || !glow || !room) return;
      room.style.setProperty("--glow-r", String(glow[0]));
      room.style.setProperty("--glow-g", String(glow[1]));
      room.style.setProperty("--glow-b", String(glow[2]));
    });
    return () => {
      stale = true;
    };
  }, [current, shown]);

  // Mouse drag; touch and trackpads scroll natively. Listeners go on the window
  // (not pointer capture) so a plain click still lands on the cover link.
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const reel = reelRef.current;
    if (!reel) return;
    dragged.current = false;
    drag.current = { x: e.clientX, left: reel.scrollLeft, moved: false };
    const onMove = (ev: PointerEvent) => {
      if (!drag.current) return;
      const dx = ev.clientX - drag.current.x;
      if (Math.abs(dx) > 4 && !drag.current.moved) {
        drag.current.moved = true;
        reel.classList.add(styles.dragging);
      }
      if (drag.current.moved) reel.scrollLeft = drag.current.left - dx;
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (drag.current?.moved) {
        dragged.current = true;
        reel.classList.remove(styles.dragging);
        centerOn(currentRef.current);
      }
      drag.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  // Clicking a side cover brings it to the centre; only the centred one opens.
  const onCoverClick = (e: React.MouseEvent, index: number) => {
    if (dragged.current) {
      e.preventDefault();
      dragged.current = false;
      return;
    }
    if (index !== currentRef.current) {
      e.preventDefault();
      centerOn(index);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    slots()[currentRef.current + step]?.querySelector("a")?.focus();
  };

  // Smooth-scroll to a slot and resolve once the reel stops (or after a cap, where
  // scrollend isn't supported).
  const glideTo = (index: number) =>
    new Promise<void>((resolve) => {
      const reel = reelRef.current;
      if (!reel) return resolve();
      const done = () => {
        clearTimeout(cap);
        reel.removeEventListener("scrollend", done);
        resolve();
      };
      const cap = setTimeout(done, 1200);
      reel.addEventListener("scrollend", done);
      centerOn(index);
    });

  const pull = async () => {
    if (rolling.current || !shown || !hand) return;
    rolling.current = true;
    // A new hand starts at the beginning: glide back there first, then roll.
    const at = Math.min(START, shown.length - 1);
    if (currentRef.current !== at) await glideTo(at);
    // Lay the hand out with the deck's three from the centre rightward, so the
    // centre window lands on the cover that was on top of the deck.
    const deck = hand.slice(0, 3);
    const rest = hand.slice(3);
    const pos = Math.min(at, rest.length);
    const next = [...rest.slice(0, pos), ...deck, ...rest.slice(pos)];
    const lo = Math.max(0, at - SPAN);
    const hi = Math.min(next.length, shown.length) - 1;
    const end = Math.min(hi, at + SPAN);
    // Give the covers that land in view a moment, so the windows stop on real art.
    await Promise.race([
      Promise.all(next.slice(lo, end + 1).map((item) => preload(item.image))),
      wait(700),
    ]);
    if (prefersReducedMotion()) {
      setFaded(true);
      land(next, at);
      return;
    }
    // The blur runs through covers already on the page, so they're cached.
    const pool = shown.map((item) => item.image);
    const columns = new Map<number, string[]>();
    for (let i = lo; i <= end; i++) {
      const [spare, ...blur] = shuffled(pool).slice(0, BLUR + 1);
      columns.set(i, [spare, next[i].image, ...blur, shown[i].image]);
    }
    setFaded(false);
    setRoll({ next, columns });
  };

  const land = (next: CurationItem[], at: number) => {
    landAt.current = at;
    setRolled(next);
    setDealt(pickFrom(shelf));
    setRoll(null);
    rolling.current = false;
  };

  const centred = shown?.[current];
  const lastWindow = roll ? Math.max(...roll.columns.keys()) : -1;

  return (
    <section ref={roomRef} className={styles.room} aria-label={shelf.label}>
      <div className={styles.glow} aria-hidden />

      <div
        ref={reelRef}
        id="curation-reel"
        aria-roledescription="carousel"
        aria-busy={roll ? true : undefined}
        className={cn(
          styles.reel,
          shelf.square && styles.square,
          roll && styles.rolling,
          faded && styles.faded,
        )}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
      >
        {shown
          ? shown.map((item, i) => (
              <div key={item.key} className={styles.slot}>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  draggable={false}
                  className={styles.cover}
                  style={
                    morph && leadKeys.includes(item.key)
                      ? {
                          viewTransitionName: `${morph}-${leadKeys.indexOf(item.key)}`,
                        }
                      : undefined
                  }
                  aria-label={`${item.title} (${item.meta})`}
                  onClick={(e) => onCoverClick(e, i)}
                  onFocus={() => {
                    if (i !== currentRef.current) centerOn(i);
                  }}
                >
                  <Image
                    src={item.image}
                    alt=""
                    fill
                    sizes="220px"
                    unoptimized
                    loading={Math.abs(i - START) <= 4 ? "eager" : "lazy"}
                    draggable={false}
                  />
                  {roll?.columns.has(i) && (
                    <span
                      className={styles.column}
                      style={
                        {
                          "--n": roll.columns.get(i)!.length,
                          "--d": `${BASE + (i - Math.min(...roll.columns.keys())) * STAGGER}ms`,
                        } as CSSProperties
                      }
                      aria-hidden
                      // The last window to stop ends the roll.
                      onAnimationEnd={
                        i === lastWindow
                          ? (e) => {
                              if (
                                e.target === e.currentTarget &&
                                rolling.current
                              )
                                land(roll.next, currentRef.current);
                            }
                          : undefined
                      }
                    >
                      {roll.columns.get(i)!.map((src, k) => (
                        <span
                          key={k}
                          style={{ backgroundImage: `url("${src}")` }}
                        />
                      ))}
                    </span>
                  )}
                </a>
              </div>
            ))
          : Array.from({ length: PLACEHOLDERS }, (_, i) => (
              <div
                key={i}
                className={styles.slot}
                style={{ "--t": i === START ? 1 : 0 } as CSSProperties}
                aria-hidden
              >
                <div className={styles.cover} />
              </div>
            ))}
      </div>

      <div className="shell">
        <div className={styles.caption}>
          <div className={styles.text} aria-live="polite">
            <h2 className={cn("type-display", styles.title)}>
              {centred && <span key={centred.key}>{centred.title}</span>}
            </h2>
            <p className={styles.meta}>{centred?.meta}</p>
          </div>
          {canPull && hand && (
            <DealDeck
              covers={hand.slice(0, 3)}
              label={`Pull for new ${shelf.label}`}
              disabled={!!roll}
              dealing={!!roll}
              onPull={pull}
              className={styles.deck}
            />
          )}
        </div>
      </div>
    </section>
  );
}

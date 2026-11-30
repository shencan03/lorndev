"use client";

import { useRef, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import styles from "@/app/ui/lever.module.css";

// Rod length either side of the pivot; a full pull moves the knob 2L down.
const L = 44;
// Past this share of the travel the lever latches and pulls.
const LATCH = 0.6;

/**
 * A slot-machine lever, seen side-on: drag the knob down (or tap it, or press
 * Enter/Space) and it pulls, then springs back. --pull runs 0 (rest) to 1 (pulled);
 * the CSS draws the rod and knob from it and eases it back.
 */
export default function Lever({
  label,
  disabled,
  onPull,
  className,
}: {
  label: string;
  disabled?: boolean;
  onPull: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ y: number; moved: boolean } | null>(null);

  const set = (p: number, mode?: "yank" | "spring") => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove(styles.yank, styles.spring);
    if (mode) el.classList.add(styles[mode]);
    el.style.setProperty("--pull", String(p));
  };

  const pull = () => {
    set(1, "yank");
    navigator.vibrate?.(12);
    setTimeout(() => set(0, "spring"), 170);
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
    const p = Math.max(0, Math.min(1, dy / (2 * L)));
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

  // Pointers are handled above; this is the keyboard (Enter/Space give a click
  // with detail 0).
  const onClick = (e: React.MouseEvent) => {
    if (e.detail === 0 && !disabled) pull();
  };

  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      disabled={disabled}
      className={cn(styles.lever, className)}
      style={{ "--l": `${L}px` } as CSSProperties}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={onClick}
    >
      <span className={styles.base} />
      <span className={cn(styles.rod, styles.up)} />
      <span className={cn(styles.rod, styles.down)} />
      <span className={styles.knob} />
    </button>
  );
}

# Song lever — design

## Intent

The songs reel on `/curation` shows a random 24 of ~430 liked songs, picked once per page
load. A slot-machine lever re-rolls that 24 in place, with a slot-machine roll, so visitors
can keep pulling for more songs without reloading the page.

## Goals / non-goals / anti-goals

- Goal: pull → fresh random 24 from the full list (repeats across pulls are fine).
- Goal: the roll looks like a slot machine — covers stream vertically, reels stop one by one.
- Non-goal: no-repeat dealing, counters, history, other shelves (they already show everything).
- Anti-goal: anything that reads as a "Shuffle" button — no text label, no chrome. The lever
  is the one playful object on the page; it must not crowd the reel at 390px.

## Constraints

- Mobile-first: works by touch with no hover; checked at ~390px and on the user's Android.
- The browser already has every song (`PackedSong[]`), so re-rolling needs no network
  beyond the new cover images.
- Animation in CSS (keyframes, transforms, `filter: blur`); JS only orchestrates classes and
  timing.
- `prefers-reduced-motion`: no roll, the new covers crossfade in.

## Approaches

- **A. Horizontal whip:** spin the existing sideways reel fast with blur, settle on the new
  set. Least code, but reads as a fast scroll rather than a slot machine.
- **B. Vertical slot reels (chosen by the user):** each visible cover becomes its own
  vertical reel; covers stream downward blurred, stopping left to right with a small bounce.
  Most slot-like; more CSS.

## Design (B)

**Lever** — sits at the right edge of the songs reel, vertically centred on the covers.
Drawn like the home page icons: a solid mauve ball on a pale plum rod, rising from a
pale plum housing, 4px corners, the icons' deep drop shadow, tilted a few degrees. Drag the knob down: the shaft follows the finger (rotateX/translate on the knob), past
~60% of travel it latches, fires the roll and springs back with an overshoot ease. A tap
also pulls (plays the full pull-and-return animation). It is a `<button aria-label="Pull
for new songs">` so it's keyboard-reachable (Enter/Space pulls). Disabled while rolling.
Only rendered for the songs shelf.

**Roll** — on pull:

1. Draw the next 24 (`shuffled(songs).slice(0, 24)`), preload the covers that will land
   in the visible slots.
2. Each visible slot (centre ± 2) gets a strip overlay: a column of ~8 random covers ending
   with its new cover, animated `translateY` from top to rest with motion blur during the
   fast part. Stop times stagger left to right (~120ms apart, total ~1.4s); each lands with
   a small overshoot bounce. Slots off screen swap without animation.
3. When the last reel stops, the overlays are removed, the reel's items become the new set,
   scroll recentres at the start slot, and the caption/glow update to the new centred song.

Scrolling and clicking the reel are paused during the roll (~1.5s).

## Left to the builder

Exact lever dimensions and travel, strip length, easing curves, blur amount, and how the
strip overlay is layered over the existing `--t` scaling (likely inside `.cover`, so scale
and greyscale still apply).

## Revision (2026-11-30): a deck, not a lever

Two drawn levers (a glossy ball, then flat CSS pieces) were rejected as looking awful:
shapes drawn to depict a mechanism read as clip art next to the site's real covers. The
handle is now the next hand itself: a deck of its first three covers, styled like the
`/curation` tile decks, standing at the right of the caption row. Pulling it down (or
tapping) deals its front card toward the reel and rolls the windows; the centre window
lands on that card. The deck nudges once per page load. See `app/ui/deal-deck.tsx`.

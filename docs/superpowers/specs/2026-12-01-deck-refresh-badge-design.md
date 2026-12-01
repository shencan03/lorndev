# Deck refresh badge — design

## Intent

Visitors see the deck at the right of the `/curation` songs caption but don't know that it
deals new songs. A small refresh mark on the deck should tell them so at a glance.

## Goals / non-goals / anti-goals

- Goal: the deck reads as "new songs" whenever someone looks, at rest included.
- Non-goal: changing how pulling, tapping or the roll work.
- Anti-goal: text labels, or anything that reads as a "Shuffle" button or as clip art.

## Approaches

- **A. Badge on the front card (chosen by the user):** always visible, and it spins on each
  beckon and during the roll.
- B. Badge only while beckoning: quieter, but between tugs (and after the 4th) the deck is
  as unclear as today.
- C. Arrow arcing around the deck: no mark on covers, but large and drawn, closest to the
  rejected levers.

## Design (A)

- A ~20px solid mauve (`var(--mauve)`) disc holding a white circular-arrow glyph, drawn as
  inline SVG (no icon library). It sits on the front card's top-left corner, the side
  facing the reel, overlapping the cover's edge by about half its size, with the cards' deep
  drop shadow.
- It belongs to the deck, not to the card, so it doesn't fly off with the dealt card. It
  rides with the deck's pull transform.
- It spins 360° once with each beckon tug, and turns continuously while `dealing` is set.
- `prefers-reduced-motion`: no spin, but it is still shown.
- It stays after the first pull. It's decorative (`aria-hidden`), and the button's
  `aria-label` already says "Pull for new songs".

## My calls (correct if wrong)

- The badge is the same size on mobile and desktop, at ~20px and ~22px.
- Mauve disc + white arrow, rather than a bare arrow, so it stays readable over any cover.

## Left to the builder

Exact glyph path, offset, spin easing. Check at 390px and on desktop in Chrome, with Dark
Reader's styles stripped.

## Separate (not in this change)

The mauve ring in the user's screenshot is the deck's `:focus-visible` outline. If it
appears after a plain tap, that's a separate bug to fix on its own.

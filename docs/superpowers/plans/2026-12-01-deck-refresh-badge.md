# Deck Refresh Badge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put a small mauve refresh badge (circular arrow) on the `/curation` songs deck so visitors can tell that it deals new songs.

**Architecture:** One decorative `<span>` holding an inline SVG, rendered inside `DealDeck`'s `<button>` after the cards. It's absolutely positioned at the front card's top-left corner. All motion is CSS keyed off the existing `.beckon` and `.dealing` classes, so the TSX gets no new state.

**Tech Stack:** Next.js (App Router, React client component), CSS Modules. There's no test runner in the repo, so verification is `pnpm lint`, `pnpm build` and a visual check in Chrome.

**Spec:** `docs/superpowers/specs/2026-12-01-deck-refresh-badge-design.md`

## Global Constraints

- Badge disc: solid `var(--mauve)`, ~20px on mobile and ~22px at `min-width: 641px`, with a white circular-arrow glyph.
- Inline SVG only; no icon library or new dependency.
- Decorative: `aria-hidden`. The button's existing `aria-label` is unchanged.
- No text labels anywhere.
- `prefers-reduced-motion`: the badge is still shown but never spins.
- The badge stays visible after the first pull.
- Mobile-first: check at 390px width. Strip Dark Reader's `style.darkreader` tags before judging colours.

## Review Focus

- **Roll in progress:** the badge must stay on the deck and turn steadily while `dealing`. It must not fly off with the dealt front card. Expected: it's anchored to `.deck`, not to `.card`.
- **Drag/pull:** the badge moves with the deck's `--pull` translate/rotate and doesn't lag or detach. Expected: it's a child of the transformed button.
- **Beckon interrupted by a pull:** `set()` removes `.beckon` mid-animation. Expected: the badge snaps back to 0° cleanly, with no stuck rotation.
- **Covers with light or white art:** expected: the badge stays readable thanks to the mauve disc and its drop shadow.
- **Tap target:** expected: the badge doesn't intercept pointer events (`pointer-events: none`), so drag and tap on it still pull the deck.

---

### Task 1: Refresh badge on the deck

**Files:**

- Modify: `app/ui/deal-deck.tsx` (the returned `<button>`; add the badge after the mapped cards)
- Modify: `app/ui/deal-deck.module.css` (new `.badge` rules, plus the reduced-motion block at the end)

**Interfaces:**

- Consumes: the existing `styles.deck`, `styles.beckon` and `styles.dealing` classes, and `--cw` on `.deck`.
- Produces: a `.badge` class in `deal-deck.module.css`. Nothing else depends on it.

- [ ] **Step 1: Load the frontend-design skill** and use its critique step on the badge (size, glyph weight, placement) before writing the CSS.

- [ ] **Step 2: Add the badge markup in `deal-deck.tsx`.**
      After the `.reverse()`d cards, add `<span className={styles.badge} aria-hidden>` containing an inline `<svg viewBox="0 0 24 24">`. The glyph is one circular-arrow stroke (an open ~300° arc plus an arrowhead), `fill="none"`, `stroke="currentColor"`, `strokeWidth` ~2.5 and round caps. A Lucide-style "rotate-cw" path is fine to hand-copy.

- [ ] **Step 3: Style `.badge` in `deal-deck.module.css`.**
  - `position: absolute`, centred on the front card's top-left corner (`left`/`top` ≈ `-10px`), `width/height: 20px` (22px inside the existing `min-width: 641px` query).
  - `border-radius: 50%`, `background: var(--mauve)`, `color: white`, grid-centred SVG at ~13px.
  - `box-shadow: 0 6px 14px -4px oklch(0 0 0 / 70%)`, `pointer-events: none`, `z-index` above all cards.
  - `.beckon .badge`: `animation: spin 1.1s cubic-bezier(0.3, 0, 0.3, 1)` (one 360° turn, synced with `tug`).
  - `.dealing .badge`: `animation: spin 0.8s linear infinite`.
  - `@keyframes spin { to { transform: rotate(1turn); } }`
  - Add `.beckon .badge, .dealing .badge` to the `prefers-reduced-motion` block with `animation: none`.

- [ ] **Step 4: Lint and build.**
      Run: `pnpm lint && pnpm build`
      Expected: both exit 0 with no new warnings in `deal-deck.*`.

- [ ] **Step 5: Visual check in Chrome** (load the claude-in-chrome skill first), with `pnpm dev` running, on `/curation`:
  - At 390px width the badge sits on the front cover's top-left corner, is fully visible and isn't clipped by the caption row. Strip Dark Reader styles first.
  - It turns once during a beckon (wait ~1.6s after load).
  - Tapping the deck shows the badge turning during the roll, staying on the deck, then resting at 0°.
  - Dragging the deck down moves the badge with it.
  - Desktop width shows the 22px size.
  - With reduced motion emulated, the badge is shown and doesn't spin.
    Save a screenshot at 390px for the user.

- [ ] **Step 6: Show the user the screenshot** (and offer the LAN URL for their Android via `next dev -H 0.0.0.0`). Adjust before committing if they ask.

- [ ] **Step 7: Commit** (only once the user approves the look)

```bash
git add app/ui/deal-deck.tsx app/ui/deal-deck.module.css docs/superpowers/specs/2026-12-01-deck-refresh-badge-design.md docs/superpowers/plans/2026-12-01-deck-refresh-badge.md
git commit -m "feat(curation): a refresh badge tells the deck deals new songs"
```

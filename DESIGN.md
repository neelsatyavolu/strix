# Strix design: Gaze

An owl fixes on one thing. Every Strix screen does the same: one thing to look at, everything else quiet around it. On Home that is the next step. In a test it is the question. In results it is the score.

Values live in `styles/tokens/`. If this file and the tokens disagree, fix one of them.

## What Strix decides

- **Accent: owl-eye gold.** Taken from the beak in the logo. It may only be used for:
  1. progress and score rings, and the thin progress bars that stand in for them
  2. the "Mark for review" flag
  3. the keyboard focus ring
  4. the unread dot
  Nothing else is gold: no buttons, links, badges, selections or icons.
- **Motif: two eyes.** The SAT has two halves, so a score is shown as two rings side by side, Reading & Writing on the left and Math on the right (`stats/ScoreEyes.jsx`). A single ring shows a single percentage (`stats/AccuracyRing.jsx`).
- **Signature movement: the eyes open.** Rings sweep from empty to their value once, when they first appear. It is the only decorative movement. The splash uses the same two rings.
- **Neutrals: lichen.** Gray with a little green in it, in light and in dark.
- **Typeface: Hanken Grotesk** for everything. Two exceptions: reading passages use the Charter serif stack because the real test sets passages in serif, and mono is for question IDs and connection codes, which people compare letter by letter.
- **Density: medium.** Rows are 56px, cards have 20 to 24px of padding.
- **The test keeps Bluebook's layout.** Header, split, footer, palette and tools stay where the real test has them. Only the finish changes.

## Color

- Three planes: the sidebar, the page (`--surface-app`), and cards (`--surface-card`). Wells inside a card use `--sunken`.
- **Ink is the action color.** Primary buttons, selected options and switches are ink on the page color. One primary button per view.
- Green and red mean right and wrong, up and down, or a destructive action. They sit on a word, figure or small icon and never fill a card. There is no amber state: a middling accuracy is plain ink.
- `--rw-color` and `--math-color` are data colors. They go on chart lines, bars and 8px dots, never on text, tiles or numbers.
- Text is readable everywhere at WCAG AA. `--text-disabled` is for disabled things only.
- Use tokens, not raw hex. Fixed exceptions: tutor ink colors, provider logos, the white page behind College Board graphs in dark mode, and the Mac window buttons in the landing picture.

## Separation

Space first, then a change of plane, then a hairline. Boxes come last.

- Cards are planes without borders or shadows. Never put a card in a card; use a well.
- Rows in a list have no lines between them. Hover is a rounded well inside the card.
- Never a line right under a heading, and never two lines in a row.
- Shadows belong to things that float: menus, dialogs, toasts, the calculator.
- No gradients, blur, glow or colored side bars.

## Type

| Role | Size / weight |
| --- | --- |
| Page title | 28 / 600 |
| Section title | 18 / 600 |
| Card or row title | 15 / 600, 14 / 500 |
| Body | 14 / 400, large 15 / 400 |
| Label | 13 / 500 |
| Caption | 12.5 / 400 |
| Figures | 28 and 44 / 600 |

Weights are 400, 500 and 600. Figures are tabular wherever they line up or change. Sentence case everywhere, no uppercase labels, no added letterspacing. Text wraps rather than being cut off on phones.

## Space and shape

4px grid. Gaps between sections are 40px, inside a section 12 to 16px. Controls 32 and 40px tall with a 9px radius, wells 12px, cards 16px, dialogs 20px. Dots, avatars, rings, switches and chips are round. Sections are as tall as their content. On phones every target is at least 44px. The test screen measures its own width (`@container test`), so opening the chat gives it the phone layout when it gets narrow.

## Motion

Helpers are in `components/sixteen/motion.jsx`; CSS parts are in `styles/tokens/motion.css`.

- **One spring** (`--spring`, 420ms) for anything that travels or changes size. Color changes take 150ms. Things leaving take 130 to 220ms.
- **One highlight travels** between tabs, segments and sidebar items (`useGlide`).
- **Pages arrive from where they are**: lower sidebar items from below, drill-ins from the right, back from the left (`Slide`). Tabs do the same sideways.
- **Menus grow from their button** and dialogs rise. Both have an exit (`usePresence`).
- **Disclosures unfold** and what is below slides with them (`Reveal`).
- **Grids reflow by gliding**: put `data-reflow` on a grid whose cards drop to a new row when the chat opens (`useReflow`).
- **Lists cascade once**, 28ms apart and at most 12 rows (`useCascade`). They don't replay on a revisit with cached data in place.
- Loading keeps the shape of what is coming. Skeletons are still. The only loops are the spinner in a busy button and the typing dots.
- Nothing delays input, and nothing moves under the pointer on hover.
- With Reduce Motion on, everything shows its final state at once.

## Icons and voice

Lucide outlines, 16 to 18px, 1.75 stroke. An icon stands alone only with a tooltip and label. Sections are named in words, not tinted tiles.

Short, plain sentences. Buttons are verbs. Empty states are one line and at most one button. If a fact is missing, leave it out.

## Checking

Look at every changed surface at 1440, 1000 and 390 wide, in light and dark, with empty, loading and error states. Record movement and step through it. Try Reduce Motion and keyboard only. Then `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm test`, `pnpm build`.

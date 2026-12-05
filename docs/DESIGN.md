# Design

Athena's visual language is **quiet intelligence**: editorial precision, generous space, fine rules, a single accent per academy, and interactions that feel like a focused study desk rather than a dashboard. Linear and Vercel informed the discipline of alignment, hierarchy, and restraint; the result is an original Persian-first identity, not a copy of either.

`Dial: ENERGY 1 / RHYTHM 2 / MOTION 1.` The voice stays calm; compositions vary between editorial lists, a comparison table, and one focused card; motion is limited to hover, focus, and short state transitions.

## 1. Identity

| Academy      | Idea                          | Accent                | Motif                                 |
| ------------ | ----------------------------- | --------------------- | ------------------------------------- |
| Athena (hub) | One engine, many disciplines  | warm neutral graphite | open diamond/owl-eye mark             |
| Logos        | Precision, argument, evidence | indigo                | premises converging into a conclusion |

Academy presets (`indigo`, `amber`, `rose`, `violet`, `blue`, `green`, `neutral`) are theme data, not engine branches. v1 ships Logos; the hub and the academy switcher render only when a second public academy exists.

Academies share structure, typography, spacing, and components. Difference comes from semantic theme variables, a small SVG mark, academy copy, and a limited geometric motif. No academy forks a component.

## 2. Tokens

Global tokens live in `src/styles/global.css` as CSS custom properties. Components use semantic variables, not raw colors. Starting values from the scope were adjusted after axe contrast checks, notably `--faint` in the light theme.

| Token         | Light     | Dark      |
| ------------- | --------- | --------- |
| `--canvas`    | `#f7f6f2` | `#0f1013` |
| `--surface`   | `#ffffff` | `#16181d` |
| `--surface-2` | `#f0eee8` | `#1c1f25` |
| `--text`      | `#1a1c21` | `#eeeff1` |
| `--muted`     | `#5b606b` | `#a4aab5` |
| `--faint`     | `#666a73` | `#8a909a` |
| `--border`    | `#e0ddd4` | `#2a2e36` |
| `--success`   | `#14653a` | `#86efac` |
| `--danger`    | `#a11f1f` | `#fca5a5` |
| `--warning`   | `#86500e` | `#f3c77c` |

Each academy preset supplies accent fill, accent-on-fill, hover, soft wash, line, and focus-ring values for both themes. For example Logos uses indigo ink/fill; the bronze `amber` preset stays available for a value/negotiation academy. In dark mode the fills become light and text on fill becomes dark.

Semantic roles are non-negotiable: success, danger, and warning do not decorate; they communicate state. Gradients, glass effects, and shadow-heavy card systems are not part of the system.

**Spacing:** 4/8/12/16/24/32/48/64 px. **Radii:** 8–10 px controls, 11–16 px panels/dialogs. **Borders:** 1 px hairline as the primary separation; shadows only for dialogs/popovers and the compact update banner.

## 3. Typography

- **Vazirmatn Variable**, local WOFF2 subsets (Arabic/Persian and Latin), weights 100–900. No CDN. License bundled.
- **Six sizes, three weights.** New UI uses these six size tokens and three weight tokens. Legacy screen CSS still contains ad-hoc sizes and display clamps; migrating them is tracked debt, and new code must not add more. Arbitrary values such as `0.73rem` or `font-weight: 650` are not accepted in new components.

| Token          | Value | Used for                            |
| -------------- | ----- | ----------------------------------- |
| `--text-micro` | 12px  | overlines, the smallest meta        |
| `--text-small` | 13px  | meta rows, captions, secondary body |
| `--text-ui`    | 14px  | controls, chips, navigation         |
| `--text-dense` | 15px  | compact body inside dense panels    |
| `--text-body`  | 17px  | reading                             |
| `--text-lede`  | 18px  | intro paragraphs                    |

| Token               | Value | Used for                              |
| ------------------- | ----- | ------------------------------------- |
| `--weight-regular`  | 400   | body copy, meta                       |
| `--weight-medium`   | 500   | controls, navigation, overline labels |
| `--weight-semibold` | 600   | headings, emphasis, `strong`          |

- Vazirmatn gets heavy quickly in Persian: 700 is never used for UI or headings. A large headline is differentiated by size and space, not by weight above 600.
- Reading body is 17 px at 1.85 line-height; the first paragraph of a lesson is 18 px. UI labels never go below 13 px, and nothing is smaller than 12 px.
- Persian text has `letter-spacing: 0`; tracked Latin caps are reserved for the wordmark, not for section labels. Section headings are Persian only; a decorative English translation of the same words was removed.
- `text-wrap: balance` on headings and `pretty` on paragraphs; no justified Persian text. `overflow-wrap: break-word`, never `anywhere`, so Persian words are not split mid-word.
- English titles, URLs, DOIs, and technical tokens use `bdi`/`dir="ltr"` isolation (`.en`, `.latin`), while Persian text stays native RTL.
- Numbers and dates for people use `Intl.NumberFormat('fa-IR')` and `Intl.DateTimeFormat('fa-IR')`; content IDs, DOIs, and raw URLs remain Latin.

The screenshots are the reference; this document does not duplicate pixel values that are visible in the code.

## 4. Layout

- Desktop frame: right sidebar 244 px, main content, optional left TOC rail 208 px; main column max 1000 px, reading measure ~68ch.
- Sidebar is a navigation surface, not a card: brand, academy identity (switcher only with 2+ academies), search shortcut, two nav groups, settings, theme, and a one-line local-data note.
- Pages are composed with editorial rules, lists, and section labels rather than repeated cards. A card is used for the focused review question, a single exercise surface, or a functionally distinct panel.
- Mobile: no sidebar; sticky compact top bar; fixed bottom nav with Today, Knowledge, Review, Practice, More; safe-area padding; 320 px-first layouts. Tables only scroll inside their own labeled region.
- The design system uses logical properties (`inline-start`, `block-end`, `margin-inline`) so RTL is native, not a flipped LTR layout.

## 5. Signature screens

1. **Root entry** — with one public academy the root renders an instant, accessible redirect into it; with two or more (current release: Logos and Midas) it renders the editorial hub (asymmetric hero, numbered academy rows with real counts, academy switcher).
2. **Today** — eyebrow, one dominant CTA, a single-column four-step daily plan with real durations and links, one live due-count line, and a featured path. Due counts are populated from local data, not hardcoded, and the page carries no second column of duplicated suggestions.
3. **Concept** — editorial reading: category breadcrumb, Persian title + English term, objectives, sticky TOC, Markdown prose with fine rules and accent-backed blockquotes, sources, practice/review actions, note/bookmark tools.
4. **Review** — calm centered card, prompt before answer, explicit reveal, rating bar with interval previews after reveal, slim progress line, keyboard hints, duplicate-safe rating, completion summary with rating distribution.
5. **Practice** — one question surface, option-by-option feedback, sample answers and self-rubric, scenario stepper, no busy cards or scoreboard.
6. **Library/Search** — list-first discovery, filters and sort, a compact command palette, full search with clear full-text/catalog fallback labels.
7. **Progress** — separated metrics with sample sizes, a simple bar chart with accessible labels, skill table, mistakes, holdout status, bookmarks and notes. No fake KPIs or mastery score.
8. **Settings** — grouped form sections, offline status/progress, backup preview and confirmation, storage diagnostics, and a guarded danger zone.

The internal gallery at `/design/` (dev or explicit QA build) shows type, tokens, controls, states, long Persian text, LTR, every accent, and both themes.

## 6. Components and states

Reusable pieces include AppShell, academy switcher, theme toggle, command palette, breadcrumbs, page headers, buttons, chips, badges, fields, choices, segmented controls, callouts, empty/error states, dialog, toasts, prose, source tables, comparison table, review card/rating controls, exercise renderers, feedback, scenario stepper, progress chart/table, note editor, offline status, backup preview, and update notice.

Every interactive component must have:

- default, hover, focus-visible, active, disabled, and loading where applicable;
- a visible empty/error path with an action;
- adequate contrast in both themes;
- ≥44 px primary touch targets;
- keyboard operation and focus return for dialogs/palettes;
- no reliance on color alone (icons, text, or patterns accompany state);
- `aria-live` announcements for asynchronous feedback/status;
- reduced-motion behavior.

## 7. Motion

- 120–220 ms, transform/opacity/color only.
- No parallax, 3D, auto-playing carousels, or forced long animation.
- Session transitions are modest (card advance), feedback is immediate; the user is never blocked by animation.
- `prefers-reduced-motion: reduce` removes transitions and smooth scrolling.

## 8. Accessibility and RTL

- Root is `lang="fa" dir="rtl"`; native landmarks, skip link, one visible `h1` per route, logical heading order, focus-visible outlines, and accessible names.
- `bdi`/`dir="ltr"` isolates English titles, URLs, DOIs, code, keyboard shortcuts, and numbers inside RTL text.
- Dialog and command palette use native `<dialog>` plus focus management; Escape closes and restores focus to the trigger.
- Tables have captions, scoped headers, and a labeled scroll region; mobile users get an explicit scroll hint, not a clipped table.
- Axe is executed in both themes across all key screens with WCAG 2.2 AA tags; the E2E suite also checks keyboard paths and horizontal overflow at 320/390/768/1024/1440 px.
- Screen-reader behavior was checked through structural/label inspection and automated rules; an independent screen-reader + real-device pass remains a release limitation unless executed on real hardware.

## 9. Visual audit

The capture command is `pnpm audit:visual` with the QA preview running. It covers the current 14 screen families (Today, library, category, concept, review, practice, progress, settings, search, evidence index, source detail, playbook index, comparison, path) at five widths in light and dark (`artifacts/screenshots/`). The capture was re-run on 2026-12-02 (140 files) after the mobile and copy pass; the reviewed evidence and remaining visual limitations are recorded in [`VERIFICATION.md`](VERIFICATION.md), not invented here.

## 10. Design decisions

- **Prefer lists and rules over cards.** Cards fragment reading and produce generic dashboard aesthetics.
- **One accent.** Multiple decorative colors compete with semantic success/danger; the academy accent is a wayfinding signal.
- **No gamification theatre.** No XP, coins, leaderboards, random rewards, or invented streaks. Progress is evidence.
- **Focused interaction surfaces.** Review and practice deliberately reduce chrome to one question and one decision.
- **Balance cannot be decorative.** Every number is computed from a real action, with a sample size/window where relevant.
- **Motion serves orientation**, not spectacle.
- **The system is shared; the identity is data.** Academy names, marks, copy, accents, and content come from configuration and assets.

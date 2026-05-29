# StarRez Mobile Inspections — prototype

A runnable, mobile-web prototype of the **StarRez Mobile Inspections** experience:
the phone flow a Resident Advisor (RA) uses to walk a building room by room,
complete a standard checklist, capture photo evidence, and produce a room
condition report they confirm.

The behaviour spec is `StarRez_Mobile_Inspections_Design_PRD.md` (the source of
truth). This is a **front-end prototype with a mock data layer** — there is no
real StarRez backend.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
```

```bash
npm run build    # type-check (tsc) + production build
npm run preview  # serve the production build
```

Designed for a phone viewport. On a desktop it renders inside a centred
phone-sized frame — resize the window or use your browser's device toolbar.

## Using the demo

The app runs as a single **Resident Advisor** (RA). The shell follows a
Material-style layout:

- **Top app bar** (header) — contextual back arrow, the current screen title,
  and the RA avatar (tap it to open **Profile**).
- **Bottom navigation** (footer) — **Today**, **End of shift**, and **Profile**.

Privacy is still enforced in the mock data layer (not just hidden in the UI):
the RA reads only rooms in their assigned area and only their own inspections.
The seed includes an inspection owned by a different RA to exercise that rule.

The demo data is seeded on first load and auto-reseeds when the seed version
changes, so the prototype always starts from a known state.

## The core flow

1. **Today** — your assigned buildings and progress.
2. **Building** — rooms grouped by floor, in **walking order** (shown as a step
   number that deliberately differs from the room number), with status and
   recurring-issue badges. Rooms can be **skipped** with a reason.
3. **Room context** — resident, last inspection, recurring flags (computed by
   comparing against the room's prior inspection), and the **Resident present?**
   toggle.
4. **Inspection** — every item starts **OK**. A clean room is confirmed in a few
   taps. Open an item to record an issue: status, type, severity, chargeable
   (a photo is **required** when chargeable), a canned description plus optional
   detail, and photos.
5. **Photo markup** — annotate with freehand draw or tap-to-place markers, and a
   caption that doubles as the photo's text description.
6. **Resident mode** — a constrained hand-off showing only the current issue and
   a comment field, with no navigation elsewhere; one tap hands the device back.
7. **Outcome** — computed from fixed rules with a templated summary line; the RA
   reviews, optionally captures resident acknowledgement, and confirms. Nothing
   is saved until confirm. The app then advances to the next room in walking
   order, or to **End of shift**.

**Try a clean room:** open any room → Start inspection → Review outcome →
Confirm. **Try an issue:** open an item → set Issue → pick type/severity →
(optionally Chargeable + photo) → pick a description → Review → Confirm.

### Outcome rules (fixed, no generated text)

In order — first match wins:

1. any chargeable item → **Pass with chargeable damage**
2. else any maintenance item → **Maintenance required**
3. else "Overall cleanliness" marked Issue → **Cleanliness fail**
4. else → **Pass**

## Accessibility

Targets WCAG 2.0 AA / Section 508.

- Status is always conveyed by **icon + text + colour** together.
- Colour contrast meets AA (verified; see below).
- 44px touch targets, visible focus, and focus moves to the screen's `<h1>` on
  every route change.
- `@axe-core/react` runs in development and logs violations to the console.
- Verified with an automated `@axe-core` (axe-core) pass driven through the full
  flow (Today → Building → Room context → Inspection → Resident mode → Outcome →
  End of shift): **0 serious/critical violations** on every screen.

## Project structure

```
src/
  types.ts              domain model (strict, no `any`)
  data/seed.ts          seeded mock store
  services/db.ts        IndexedDB persistence (survives reload)
  services/api.ts       mock backend: latency + role-scoped reads  <- real API goes here
  store/useSession.ts   current RA session
  store/useChrome.ts    title/back for the top app bar
  store/useInspection.ts in-progress inspection draft
  lib/outcome.ts        fixed outcome rules + templated summary
  lib/recurring.ts      recurring-flag comparison
  components/           reusable UI (status control, item editor, photo markup, …)
  screens/              the eight screens
```

## Scope

Front-end prototype only. Online-only (no offline mode / service worker / upload
queue). All logic is rule-based — no AI, ML, or generated text. The RA confirms
every report; the system never finalises a charge, work order, or resident
message on its own. Covers the RA mobile inspection flow only.

The mock data layer (`src/services/api.ts`) marks where real, server-side,
authenticated StarRez API calls would replace it — including the privacy/role
enforcement, which a production system must enforce on the server.

## Tech

React 18 · TypeScript (strict) · Vite · React Router · Tailwind CSS v4 ·
Zustand · `@axe-core/react`.

# StarRez Mobile Inspections — prototype (v2)

An offline-first, installable mobile-web prototype of **StarRez Mobile
Inspections**: a **field-inspection task queue** for Resident Advisors (RAs).
The RA works a walking-order list of rooms, confirms what's good in bulk,
documents only the exceptions with structured options and timestamped photos,
and produces a room condition report they confirm.

Source of truth for behaviour: `StarRez_Mobile_Inspections_PRD_v2.md` (repo
root). This is a **front-end prototype with a mock data layer** — there is no
real StarRez backend.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
```

```bash
npm run build    # type-check (tsc) + production build (also builds the PWA SW)
npm run preview  # serve the production build
```

Designed for a phone viewport; on desktop it renders inside a centred
phone-sized frame (use the browser device toolbar for the full effect).

### Install as a PWA

The app ships a service worker + web manifest, so it's installable and runs
offline. In Chrome/Edge, open the app and use **Install app** from the address
bar / ⋮ menu (or "Add to Home Screen" on mobile). The service worker is enabled
in dev too, so offline works on `npm run dev`.

## Using the demo

The header's **account control** (top-right avatar) opens the account & demo
sheet:

- **Role — RA / Supervisor / Admin.** Visibility is enforced in the data layer,
  not just the UI: an RA sees only their own tasks in their areas; a supervisor
  sees their whole area across RAs; an admin sees everything. The seed includes
  tasks owned by a second RA so the difference is observable.
- **Connection — Online / Offline.** Simulates connectivity. Offline, the full
  flow still works; completed inspections queue as **Pending** and flip to
  **Synced** when you go back online (also retryable from End of shift).
- **Reset demo data** restores the seed.

## The flow

1. **Queue / building picker** — assigned tasks in walking order (the route
   deliberately differs from room-number order), grouped by floor with per-floor
   counts. Type tags (Move-in / Move-out / Routine), status, and flags
   (Recurring, Baseline ready). **Continue** resumes the next task; **search**
   jumps to a room/resident; **filter chips** (status / type / recurring) keep
   walking order. With >1 building assigned, a building picker is the landing.
2. **Task context** — type and what it means; for a move-out, the move-in
   baseline summary; recurring re-check list; resident; **Resident present?**
   toggle. "Can't access this room" records a reason.
3. **Inspection** — every item starts **Good**. **Mark all good** or per-section
   bulk completes the clean path fast. Flagging an item opens the inline editor:
   issue type, **responsibility** (Resident/Property), severity, **chargeable**
   (only when Resident; a photo is required), a library description + optional
   detail, and timestamped photos with markup. On a move-out, each item shows
   its **move-in baseline inline**. Drafts auto-save and survive reload.
4. **Resident mode** — a constrained hand-off (only the current issue + a
   comment field; one tap hands control back).
5. **Review & sign** — computed outcome + per-item routing (charge / work
   order); invalid items block confirm; resident sign-off when present.
6. On confirm — advance to the next task; a move-in writes the room's baseline;
   a **move-out generates the move-in-vs-move-out comparison report**.
7. **End of shift** — completed / skipped-inaccessible (with reasons) /
   remaining, plus per-report sync status with retry.

**Try a clean room:** open any room → Start → **Mark all good** → Review →
Confirm. **Try a move-out:** open Room G04 or 101 → see the baseline inline →
flag an item → Review → Confirm → the comparison report generates.

### Outcome rules (fixed — no generated text)

In order, first match wins: any chargeable item → **Pass with chargeable
damage**; else any maintenance item → **Maintenance required**; else "Overall
cleanliness" is an issue → **Cleanliness fail**; else → **Pass**. The comparison
report is likewise built by rules from the two inspections.

## Tech / architecture

React 18 · TypeScript (strict) · Vite · React Router · Tailwind CSS v4 ·
Zustand · **Dexie (IndexedDB)** · **vite-plugin-pwa (Workbox)** · `@axe-core/react`.

```
src/
  types.ts                 domain model (strict, no `any`)
  db/schema.ts             Dexie database (the offline local store)
  db/seed.ts               seed + reset (mixed task set, baselines)
  services/api.ts          mock backend over Dexie; role-scoped reads  <- real API seam
  store/useSession.ts      role + online/offline + sync trigger
  store/useInspection.ts   Dexie-backed, auto-saving inspection draft
  store/useChrome.ts        header title/back
  lib/                     outcome, comparison, validation, labels, dates
  components/              header, account sheet, status control, item editor,
                          photo markup, badges, modal, toggle, segmented
  screens/                Queue, BuildingPicker, TaskContext, Inspection,
                          ResidentMode, Review, Comparison, EndOfShift
```

The local IndexedDB store is the on-device source of truth — that's what makes
the app work fully offline. `services/api.ts` is the seam where a real,
server-authenticated StarRez API (which must enforce the role/privacy scoping
server-side) would replace the mock.

## Accessibility

Targets WCAG 2.0 AA / Section 508. Status uses icon + text + colour together;
contrast verified; 44px targets; visible focus; focus moves to the screen `<h1>`
on every route change. An automated `@axe-core` pass driven through the full
flow reports **0 serious/critical violations** on every screen.

## Scope

Front-end prototype only; rule-based (no AI/ML/generated text); the RA confirms
every report (nothing finalises a charge, work order, or message on its own);
RA mobile flow only (no StarRez Web, no resident app, no work-order management
beyond flagging + routing). Templates and description libraries are seeded, not
authored on mobile.

# StarRez Mobile Inspections — agent notes (v2)

Offline-first mobile prototype of the StarRez RA inspection flow, built as a
**field-inspection task queue**. Source of truth: `StarRez_Mobile_Inspections_PRD_v2.md`.

## Stack
- React 18 + TypeScript (strict) + Vite
- React Router · Tailwind CSS v4 · Zustand
- Dexie (IndexedDB) — local store; offline-first
- vite-plugin-pwa (Workbox) — service worker + manifest
- `@axe-core/react` in dev

## Rules
- Rule-based only. No AI, ML, generated text, or suggestions.
- Offline-first: complete inspections offline; queue + sync when online.
- The RA confirms every report; nothing finalises a charge/work order on its own.
- TypeScript strict; no `any` in app code. Small, focused components.
- WCAG 2.0 AA. Status uses icon + text + colour together. Navy is the brand
  colour; one positive token (ok) and issue/warn tokens.

## Model
- Unit of work = inspection **task** (room × date × type × template).
- Types: move_in / move_out / routine, each with distinct behaviour.
- Move-out shows the move-in baseline inline and generates a comparison report.
- `services/api.ts` is the mock backend over Dexie and the seam for a real,
  server-side-enforced StarRez API.

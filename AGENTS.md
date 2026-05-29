# StarRez Mobile Inspections — agent notes

Front-end prototype of the StarRez mobile inspection flow for Resident Advisors.
Source of truth for behaviour: `StarRez_Mobile_Inspections_Design_PRD.md` in the repo root.

## Stack
- React 18 + TypeScript (strict) + Vite
- React Router v6
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Zustand for app state
- Mock data layer in `src/services/api.ts` (in-memory + IndexedDB), no real backend

## Rules
- Rule-based only. No AI, ML, generated text, or suggestion engines.
- Online-only. No offline mode / service worker / multi-room upload queue.
- The RA confirms every report; nothing finalises a charge or work order on its own.
- TypeScript strict; no `any` in app code. Small, focused components.
- Accessibility target: WCAG 2.0 AA. Status uses icon + text + colour together.

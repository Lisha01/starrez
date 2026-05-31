# Design PRD — StarRez Mobile Inspections

**Product area:** StarRez Operations — Inventory & Inspections (Mobile)
**Document type:** Design PRD (experience-led)
**Status:** Draft for review
**Date:** 30 May 2026
**Author:** _[you]_
**Reviewers:** _[Product, Design, Engineering, Accessibility, pilot customer]_

---

## 1. Overview

StarRez is the unified platform that helps housing providers run thriving residential communities. This project brings the **Inventory & Inspections** capability to mobile, giving **Resident Advisors (RAs)** a fast, defensible way to complete **room condition reports** while standing in the room.

The app is built as a **field-inspection task queue**. An RA opens the app to a list of assigned inspection tasks, sorted in walking order, and works down it room by room. Each task has a **type** — move-in, move-out, or routine — that determines the checklist and how the inspection behaves. The RA confirms what is good in bulk, documents only the exceptions with structured options and photos, and produces a report that feeds StarRez's downstream workflows: resident charges, maintenance work orders, and resident communications.

Three ideas shape every screen:

- **Effort goes only where there is a problem.** A clean room is confirmed in seconds. A problem is documented quickly with fixed options and a photo.
- **The record is defensible.** Timestamped photos, a move-in-to-move-out comparison, and resident sign-off make the data hold up when charges are disputed.
- **The data is consistent and accurate by construction.** Structured inputs and shared phrase libraries mean the same situation is recorded the same way by every RA.

The app is **rule-based**. All logic — which items changed since move-in, what a room's outcome is — is computed from the data the RA enters, using fixed rules. The app uses no AI, machine learning, or generated text.

---

## 2. Problem and why it matters

Student housing inspection is a high-volume, time-boxed scramble: move-in and move-out inspections cluster into the same few weeks, an RA can face dozens of rooms in a shift, and the data drives money (charges), safety (maintenance), and trust (resident communication). The recurring failure modes are inconsistent or incomplete data, the sheer volume against a tight deadline, and charge disputes that the documentation can't settle.

RAs are tech-comfortable student staff who may lack professional documentation discipline, so the app — not the person — has to enforce completeness, consistency, and evidence, while staying fast enough that an RA never feels tempted to cut corners.

---

## 3. Goals and non-goals

### Goals

1. Let an RA confirm a clean room in a few taps and document a problem quickly, one-handed, while standing.
2. Produce consistent reports through structured inputs and a shared description library.
3. Make reports defensible with per-item timestamped photos, a move-in-to-move-out comparison, and resident sign-off.
4. Handle a mixed day — move-in, move-out, and routine tasks together — with the right checklist and behaviour for each.
5. Guide the RA through the building in physical walking order, with the next task always one tap away.
6. Keep working when connectivity drops (see §11, a decision to confirm).
7. Meet WCAG 2.0 AA and Section 508.
8. Keep each RA's work private to them, while giving supervisors and admins the visibility they need.

### Non-goals (this release)

- No AI, machine learning, or generated text anywhere in the flow.
- The StarRez Web inspection experience (configured there, not redesigned here).
- A resident-facing app — residents interact only through the RA's device during an inspection.
- Autonomous decisions — the RA confirms every report; the system never finalises a charge, work order, or message on its own.
- Maintenance work-order management beyond flagging and routing an issue.
- Authoring checklist templates or description libraries on mobile (done in StarRez Web).

---

## 4. Who this is for

| Role | Who they are | What they can see | What they can do |
|---|---|---|---|
| **Resident Advisor (RA)** | Student staff supporting residence life | Only tasks in their assigned areas, and only their own inspections | Complete inspection tasks, record exceptions and photos, confirm and route reports, capture resident comments and sign-off |
| **Supervisor / Hall Director** | Staff overseeing an area | All inspections within their area, across all RAs in it | Review, reassign tasks, follow up, see area progress |
| **Admin** | Housing operations | All inspections across all areas | Everything above, plus configure walking routes, checklist templates per type and room type, description libraries, and assignments |

**Privacy rule:** An RA can never see another RA's activity or inspections. This is enforced when data is requested from the server, not only hidden in the screen.

---

## 5. Core model: the inspection task

The unit of work is the **inspection task**: one room, on one date, of one **type**, using one **checklist template**. A day's assignment is a set of these tasks, which can span types and buildings. Type is a property of the task, not of the day — so a single shift routinely mixes all three.

| Type | Purpose | How the inspection behaves |
|---|---|---|
| **Move-in** | Establish the baseline condition for the incoming resident | No charges. Every item's recorded state becomes the baseline that the future move-out compares against. |
| **Move-out** | Identify what changed since move-in and route charges or repairs | Each item shows its **move-in baseline inline**; the RA records only what changed. Drives the comparison report and chargeable items. |
| **Routine** | Periodic health, safety, and maintenance check | No resident charges. Emphasis on safety items (smoke detector, electrical, egress, damp/mold). Routes maintenance only. |

Each task carries: room, type, status (Not started, In progress, Complete, Skipped, Could not access), the resident, a walking-route position, a due date, and flags (a recurring issue from the last inspection, or an available move-in baseline).

---

## 6. How the app keeps data consistent, accurate, and defensible

This is the core promise, so the mechanisms are explicit and split by what they protect.

**Consistency — the same situation recorded the same way by every RA:**

- **Fixed options.** Item status, issue type, responsibility, and severity are chosen from set lists, never typed.
- **One standard checklist per type and room type.** Everyone inspects the same fixtures in the same order, so nothing is skipped and the vocabulary matches.
- **Shared description library.** Each fixture offers a short list of common problem descriptions (for example, "chipped surface," "stain," "not working"). Free text exists only as an optional extra detail. These libraries are configured in StarRez Web.

**Accuracy — the record matches the real condition of the room:**

- **Move-in baseline inline (move-out tasks).** The RA sees how each item was at move-in and records only what changed, so a resident is never charged for a previous occupant's damage.
- **Photo evidence.** Flagging a problem prompts for a photo; a chargeable item requires one.
- **RA confirmation.** The RA reviews and confirms every flagged item and the room's outcome before anything is saved.

**Defensibility — the report holds up in a dispute:**

- **Per-item timestamped photos** captured in the app, with annotation and a caption.
- **The comparison report** (move-in vs move-out), generated automatically from the two inspections.
- **Resident sign-off.** When present, the resident reviews a plain-language summary and agrees or records a disagreement — a shared, dated record that prevents later disputes.

---

## 7. The experience, step by step

### 7.1 The queue — home

The RA opens the app to **their task queue**: every assigned inspection, sorted in walking order, with the next task one tap away via a persistent **Continue** action. The header is a working header — the building (or "Today" when multiple buildings are assigned) as the title, a count and nearest due date as the subtitle, a search control, and a single account control. No brand chrome.

Each task row shows the room number, its **type tag** (Move-in / Move-out / Routine), its status, and any flag (recurring issue, or "baseline ready" for a move-out). Completed tasks collapse to compact one-line rows so a large building stays scannable; per-floor counts replace re-reading the building total.

The route is the default path. **Search** jumps to a specific room or resident (for interruptions — "a resident messaged about 214, take me there"). **Filters** are escape hatches for mop-up and triage: by status (Remaining, Skipped), by type (show only move-outs), or by flag (Recurring). Whatever filter is active, tasks still sort in walking order.

When an RA is assigned more than one building, the queue groups by building; a lightweight building picker is the landing, and each building opens into its walking-order queue.

### 7.2 Task context — before inspecting

Opening a task shows a short context card whose content depends on type:

- **Type and what it means**, stated plainly (for a move-out: "comparing against move-in"; for a move-in: "setting the baseline").
- **Move-in baseline / last inspection** — for move-outs, a summary of the baseline; for any type, the previous outcome and flagged items, expandable.
- **Recurring flags** — items flagged last time that the RA should re-check.
- **Resident** — name and assignment (minimal on-screen PII).
- **Resident present?** — a toggle (with a visible state) that enables resident comments and the sign-off step.

### 7.3 Inspect — exception-based capture

The checklist comes from the task's template (type × room type). **Every item starts marked Good.** The screen offers a true fast path:

- **Mark all good** completes a pristine room at once.
- **Per-section bulk** marks a whole section (for example, all bathroom fixtures) good in one action.

The RA then opens only the **exceptions**. Tapping an item expands a structured editor inline (it appears only when an item is flagged, so the clean path stays uncluttered):

- **Status** — Good, Issue, or Not applicable (icon + label + colour together).
- **Issue type** — Damage, Maintenance, or Cleanliness (routes the issue downstream).
- **Responsibility** — Resident or Property (drives whether it can be chargeable).
- **Severity** — Minor, Moderate, or Severe.
- **Chargeable?** — off by default, available only when responsibility is Resident; when on, a photo is required.
- **Description** — chosen from the item's library, with an optional extra-detail field (typed or via the device keyboard's dictation).
- **Photo(s)** — taken in the app, timestamped, marked up (draw, arrow, circle, or text label, with a tap-to-place alternative), and captioned; the caption is the photo's text description.

On a **move-out task**, each item shows its **move-in baseline state inline** ("Move-in: good"), so the RA is recording the *delta*, not re-inspecting from zero. A flagged move-out item is automatically the basis of the comparison report.

A draft auto-saves continuously and can be reassigned to another RA if needed; leaving and returning resumes exactly where the RA left off.

### 7.4 Capture resident input — when present

With **Resident present** on, each issue gains an **Add resident comment** option. The RA can hand the device to the resident in a constrained **Resident mode** showing only the current issue and a comment field; in this mode the device cannot navigate to other rooms, residents, or other RAs' data, and the RA reclaims it with one tap. The resident's input is stored as a clearly labelled "Resident comment," separate from the RA's notes.

### 7.5 Review, route, and sign — the outcome

After the checklist, the RA reaches a **review screen** that lists only the flagged items and the room's **outcome**, computed from fixed rules:

- Any chargeable item → **Pass with chargeable damage**
- Else any maintenance item → **Maintenance required**
- Else overall cleanliness marked Issue → **Cleanliness fail**
- Else → **Pass**

For each flagged item the RA confirms its routing (charge to resident / work order to maintenance). When a resident is present, they review a plain-language summary and **sign to agree or record a disagreement**. Nothing is saved, and no charge, work order, or message is triggered, until the RA confirms.

### 7.6 Advance and finish

On confirm, the app advances to the **next task in walking order** and the queue updates. A progress indicator shows complete, remaining, and skipped. At the end of the shift, an **end-of-shift summary** shows tasks completed, tasks skipped or inaccessible (with reasons), and the sync status of everything captured.

### 7.7 The comparison report (move-out)

When a move-out inspection is confirmed and a move-in baseline exists, the app produces a **move-in vs move-out comparison**: each item's baseline state beside its move-out state, with the deltas, photos, severities, and chargeable flags. This is the artifact that settles disputes and supports charge recovery, and it is generated by rules from the two inspections — no authoring required.

---

## 8. Connectivity — recommended: offline-first **(decision to confirm)**

> **Decision to confirm.** This section is written offline-first because every comparable field-inspection tool treats offline as mandatory — inspectors routinely lose signal in stairwells, basements, and concrete cores, and losing a half-finished inspection is unacceptable. A previous direction set this product to online-only. Please confirm offline-first, or revert this section to online-only; the rest of the PRD is unaffected either way.

Recommended behaviour: on shift start (or last connection) the app caches the RA's tasks, templates, description libraries, resident info, last inspections, and move-in baselines. The RA can complete inspections — including photos and notes — **fully offline**. Completed inspections queue and **auto-sync** when connectivity returns; a persistent status shows Synced / Pending / Failed, and failures are retryable and never block continuing. Drafts auto-save locally and survive app restarts.

---

## 9. Screens

1. **Queue** — assigned tasks in walking order, type tags, status, flags; search; filters; Continue.
2. **Building picker** — only when multiple buildings are assigned.
3. **Task context** — type and meaning, baseline/last inspection, recurring flags, resident, Resident present? toggle.
4. **Inspection** — exception-based checklist with Mark all good, per-section bulk, and the per-item editor; move-in baseline inline on move-outs.
5. **Photo markup** — capture, annotate, caption.
6. **Resident mode** — single-issue comment capture for the resident.
7. **Review & sign** — flagged items, computed outcome, routing, RA confirm, optional resident sign-off.
8. **End of shift** — completed, skipped/inaccessible with reasons, sync status.
9. **Comparison report** — move-in vs move-out, generated on confirm (viewable on device and in StarRez Web).

---

## 10. Accessibility (WCAG 2.0 AA / Section 508)

Section 508 follows WCAG 2.0 AA, so meeting AA satisfies both.

- **Contrast:** text and meaningful UI at least 4.5:1 (3:1 for large text and UI components).
- **Three cues for status:** icon, text label, and colour together — colour is never the only indicator.
- **Touch targets:** at least 44×44 points; primary actions reachable one-thumb.
- **Text scaling:** content and function intact at 200% text size.
- **Screen readers:** every control labelled; logical reading and focus order; focus moves to the heading on navigation; status changes announced ("Desk marked as Issue").
- **Input choice:** tapping, typing, and keyboard dictation all available; no action depends on a single input method.
- **Images:** every photo caption serves as its text description; annotation has a tap-to-place alternative to drawing.
- **No timing limits:** interactions are not timed; an interrupted inspection resumes.
- **Operable:** focus always visible; full keyboard and switch operation.
- **Plain language:** the resident summary and sign-off are written for easy comprehension.
- **Validation:** automated checks plus a manual screen-reader audit before release, including an RA who uses assistive technology in the pilot.

---

## 11. Edge cases

- **Mixed-type day** — each task carries its own type, template, and behaviour; the queue makes type visible at a glance.
- **No move-in baseline for a move-out** — the comparison degrades gracefully to a standalone move-out report, clearly noted.
- **Resident not present or declines** — proceed and record "resident not present."
- **Resident disagrees at sign-off** — record the disagreement, submit, flag for the supervisor.
- **Room inaccessible** — mark "Could not access" with a reason; excluded from the completed count, listed at end of shift.
- **Chargeable item without a photo** — the photo is required before the item can be saved.
- **Connectivity drops** — per §8; nothing is lost.
- **Assignment changes mid-shift** — reassignment does not orphan an in-progress task.
- **Previously flagged issue now fixed** — the RA can mark a recurring item as resolved.

---

## 12. Success metrics

- Median time to complete a clean room (target under one minute) and a room with issues.
- Share of clean rooms completed via Mark all good / bulk actions (a measure of the fast path working).
- Inspection completion rate and the rate of tasks abandoned mid-inspection.
- Share of issues with a photo; share of chargeable issues with a photo (target near 100%).
- Share of descriptions chosen from the library vs free text (a measure of consistency).
- Share of move-outs with a generated comparison report.
- Resident sign-off rate and the downstream charge-dispute rate (expected to fall).
- Recurring-issue catch rate (last-inspection flags correctly re-checked).
- Accessibility: WCAG 2.0 AA audit passed; core tasks completed with a screen reader.

---

## 13. Open decisions and questions

1. **Connectivity** — confirm offline-first (recommended, §8) or online-only.
2. **Charge amounts** — does StarRez hold a damage/charge price list the app can surface as an estimate, or is the chargeable flag qualitative for now?
3. **Resident sign-off** — what makes the sign-off binding for an institution, and does it vary by region?
4. **Resident mode** — is the constrained hand-off sufficient, or does resident-entered data need separate consent?
5. **Languages** — do residents need the summary and sign-off in languages other than the RA's?
6. **Supervisor role** — in this release or a fast follow?
7. **Description libraries** — who owns and maintains the per-fixture lists in StarRez Web, since these carry the consistency of the data?
8. **Routine checklist scope** — confirm the health-and-safety item set (smoke detector, electrical, egress, damp/mold, security) for routine tasks.

---

## 14. Design grounding

The core loop is modelled on the field-inspection category rather than on resident-facing apps. Established inspection tools converge on the same playbook this PRD adopts: exception-based capture with bulk "all good," shared phrase libraries for consistent notes, per-item timestamped photos with annotation, move-in-to-move-out comparison reports, digital sign-off, and offline capture with sync. Student-housing-specific tools confirm the defining challenge — high volume, a tight time frame, and a mix of move-in, move-out, and routine inspections happening at once — which is exactly what the task-queue model and per-task types are designed to absorb.

From the resident-facing apps (OYO Life, coliving.com) the design borrows only the consumer-grade polish and the resident-trust patterns — clean cards, friendly empty states, a few-tap feel, and an attributed resident comment plus sign-off. The spine stays operational: a worker doing repetitive work at speed, in keeping with StarRez's aim of saving staff time and reducing administrative burden across thriving residential communities.

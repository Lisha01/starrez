# Design PRD — StarRez Mobile Inspections

**Product area:** StarRez Operations — Inventory & Inspections (Mobile)
**Document type:** Design PRD (experience-led)
**Status:** Draft for review
**Date:** 29 May 2026
**Author:** _[you]_
**Reviewers:** _[Product, Design, Engineering, Accessibility, pilot customer]_

---

## 1. Overview

StarRez is the unified platform that helps housing providers run thriving residential communities. This project extends the **Inventory & Inspections** capability to mobile, giving **Resident Advisors (RAs)** a fast, mobile-friendly way to complete **room condition reports** while standing in the room.

An RA is assigned a set of rooms for an inspection cycle (move-in, move-out, or routine). Using a phone, they move through a building room by room, record the condition of furniture and fixtures, capture photo evidence, and produce a room condition report. These reports feed downstream StarRez workflows: resident charges, maintenance work orders, and resident communications.

The experience is designed around one idea: **the RA spends effort only where there is a problem.** A clean room is confirmed in a few taps. A room with issues is documented quickly using structured options and photos. Every report is reviewed and confirmed by the RA before it is saved.

The app is **rule-based**: all logic (which issues recur, what the room's outcome is) is calculated from the data the RA enters, using fixed rules. It does not use AI, machine learning, or generated text.

---

## 2. Goals

1. Let an RA complete a clean room in a few taps and document an issue quickly, one-handed, while standing.
2. Produce accurate, consistent room condition reports through structured inputs and photo evidence.
3. Show the RA what was flagged in the room's last inspection, so recurring problems are caught.
4. Guide the RA through the building in physical walking order.
5. Let residents add comments and acknowledge the report when they are present.
6. Meet WCAG 2.0 AA and Section 508 accessibility standards.
7. Keep each RA's work private to them, while giving supervisors and admins the visibility they need.

---

## 3. Who this is for

| Role | Who they are | What they can see | What they can do |
|---|---|---|---|
| **Resident Advisor (RA)** | Student staff who support residence life | Only rooms in their assigned areas, and only their own inspections | Complete inspections, record issues and photos, confirm reports, capture resident comments |
| **Supervisor / Hall Director** | Staff overseeing an area | All inspections within their area, across all RAs in it | Review inspections, reassign rooms, follow up |
| **Admin** | Housing operations | All inspections across all areas | Everything above, plus configure routes, checklist templates, canned descriptions, and assignments |

**Privacy rule:** An RA can never see another RA's activity or inspections. This is enforced by the system when data is requested, not only hidden in the screen.

---

## 4. How the app keeps data accurate and consistent

This is the core promise of the feature, so the mechanisms are explicit.

**Consistency** — the same situation is recorded the same way by every RA:
- **Fixed options.** Item status, issue type, and severity are chosen from set lists, never typed freely.
- **One standard checklist per room type.** Every RA inspects the same fixtures in the same order, so nothing is skipped and the same vocabulary is used.
- **Canned descriptions.** Each fixture offers a short list of common problem descriptions to choose from (for example, "chipped surface," "stain," "not working"). Free text is available only as an optional extra detail.

**Accuracy** — the report matches the real condition of the room:
- **Photo evidence.** Recording an issue prompts for a photo. An issue marked chargeable requires a photo.
- **Last-inspection context.** Before inspecting, the RA sees what was flagged last time, so new damage is distinguished from pre-existing damage. This prevents charging a resident for a previous occupant's damage.
- **RA confirmation.** The RA reviews and confirms every issue and the room's final outcome before the report is saved.
- **Resident acknowledgement.** When a resident is present, they review the report and either agree or note a disagreement, creating a shared, dated record that prevents later disputes.

---

## 5. The experience, step by step

### 5.1 Open the app — Today
The RA opens the app and sees **Today**: the buildings and areas assigned to them for the current cycle, each with progress (for example, "Hellersdorf Hall — 12 of 40 complete"). They see only their own assignments.

### 5.2 Choose a building — rooms in walking order
The RA selects a building and sees its rooms grouped by floor, listed in the **walking order** for that building (the physical route an RA takes), which an admin configures per building. Each room shows its number, its status (Not started, In progress, Complete, or Skipped), and a badge if an issue was flagged in its last inspection. The RA can mark a room **Skip / come back** if it is currently inaccessible.

### 5.3 Open a room — context first
Opening a room shows a short context card before any data entry:
- **Last inspection** — the previous outcome and any issues that were flagged, expandable.
- **Recurring flags** — items flagged in the last inspection that the RA should re-check, shown as badges on those items.
- **Resident** — the current resident's name and room assignment.
- **Resident present?** — a toggle the RA turns on when the resident is with them, which enables resident comments and the acknowledgement step.

### 5.4 Inspect the room — the checklist
The room shows a standard checklist of fixtures (for example: Walls, Floor, Bed/Mattress, Desk, Chair, Wardrobe, Lamp/Lighting, Window/Blinds, Door/Lock, Sink/Tap, Toilet, Shower, Smoke detector, Overall cleanliness). The checklist comes from the room type's template, configured in StarRez Web.

**Every item starts marked OK.** For a clean room, the RA scrolls, confirms, and moves on.

To record a problem, the RA taps an item to open it and fills in:
- **Status** — OK, Issue, or Not applicable (shown as a large control using an icon, a text label, and color together).
- **Issue type** — Damage, Maintenance, or Cleanliness (this routes the issue to the right downstream workflow).
- **Severity** — Minor, Moderate, or Severe.
- **Chargeable?** — off by default. When on, a photo is required.
- **Description** — chosen from the item's canned-description list. An optional "additional detail" field is available for anything not covered. The RA can type, or use their device keyboard's built-in dictation if they prefer.
- **Photo(s)** — taken in the app, then marked up (draw, arrow, circle, or text label) and given a caption. The markup offers a tap-to-place option as well as drawing, and the caption serves as the photo's text description.

### 5.5 Capture resident input — when present
When **Resident present** is on, each issue gains an **Add resident comment** option. The RA can also hand the device to the resident in **Resident mode**, which shows only the current issue and a comment field; in this mode the device cannot move to other rooms, other residents, or other RAs' data, and the RA takes the device back with one tap. The resident's comment is saved as a clearly labelled "Resident comment," separate from the RA's notes.

### 5.6 Review the report — the room outcome
After the checklist, the RA sees the room's **outcome**, which the app calculates from the recorded items using fixed rules:
- Any chargeable item → **Pass with chargeable damage**
- Any maintenance item → **Maintenance required**
- Overall cleanliness marked Issue → **Cleanliness fail**
- Otherwise → **Pass**

The screen lists every flagged item with its type, severity, chargeable status, photos, and any resident comments. The RA reviews this, edits anything that needs changing, and **confirms**. Nothing is saved, and no charge, work order, or resident message is triggered, until the RA confirms. When a resident is present, the resident reviews a plain-language summary and either agrees or notes a disagreement.

### 5.7 Move on — next room and end of shift
On confirm, the app moves to the next room in the walking order. A progress indicator shows complete, remaining, and skipped rooms. At the end of the cycle, the RA sees an **end-of-shift summary**: rooms completed, rooms skipped or inaccessible (with reasons), and any report that did not submit and needs a retry.

### 5.8 Connectivity
The app works while connected to the network. If a single report fails to submit (for example, a brief signal drop), the app keeps the room's data on screen and offers a retry, so nothing is lost. The app requires a connection to inspect; it does not store a backlog of rooms for later upload.

---

## 6. Screens

1. **Today** — assigned buildings and progress.
2. **Building** — floors and rooms in walking order, with status and recurring-flag badges; skip control.
3. **Room context** — last inspection, recurring flags, resident, Resident present? toggle.
4. **Inspection** — the checklist and the per-item editor.
5. **Photo markup** — capture, annotate, caption.
6. **Resident mode** — single-issue comment capture for the resident.
7. **Outcome** — calculated outcome and item summary, RA confirm, optional resident acknowledgement.
8. **End of shift** — completed, skipped, and any reports to retry.

---

## 7. Accessibility (WCAG 2.0 AA / Section 508)

Section 508 follows WCAG 2.0 AA, so meeting AA satisfies both.

- **Contrast:** text and meaningful UI at least 4.5:1 (3:1 for large text and UI components).
- **Status uses three cues together:** an icon, a text label, and color. Color is never the only indicator.
- **Touch targets:** at least 44×44 points; primary actions reachable with one thumb.
- **Text scaling:** content and function remain intact at 200% text size.
- **Screen readers:** every control is labelled; reading and focus order are logical; status changes are announced (for example, "Desk marked as Issue").
- **Input choice:** typing, tapping, and keyboard dictation are all available; no action depends on a single input method.
- **Images:** every photo has a caption that serves as its text description; photo markup has a tap-to-place option in addition to drawing.
- **No timing limits:** interactions are not timed; an interrupted inspection can be resumed.
- **Operable:** focus is always visible; full keyboard and switch operation is supported.
- **Plain language:** the resident summary and acknowledgement are written for easy comprehension.
- **Validation:** automated checks plus a manual screen-reader audit before release, including an RA who uses assistive technology in the pilot.

---

## 8. Edge cases

- **Resident not present or declines** — proceed and record "resident not present."
- **Resident disagrees** — record the disagreement, submit the report, flag it for the supervisor.
- **Room inaccessible** — mark "Could not access" with a reason; it is excluded from the completion count and listed at end of shift.
- **Chargeable issue without a photo** — the app requires the photo before the item can be saved.
- **Connection drops mid-room** — the room's data stays on screen; the RA retries when the connection returns.
- **Submission fails** — the app shows a clear retry and never discards the data.
- **Assignment changes mid-cycle** — a reassignment does not lose an in-progress room.
- **Previously flagged issue is fixed** — the RA can mark a recurring item as resolved.

---

## 9. Success metrics

- Median time to complete a clean room (target: under one minute) and a room with issues.
- Inspection completion rate and the rate of rooms abandoned mid-inspection.
- Share of issues with a photo; share of chargeable issues with a photo (target near 100%).
- Share of descriptions chosen from canned options versus free text (a measure of consistency).
- Share of last-inspection flags correctly re-checked (a measure of recurring-issue catching).
- Resident acknowledgement rate and the downstream charge-dispute rate (expected to fall).
- Accessibility: WCAG 2.0 AA audit passed; core tasks completed successfully with a screen reader.

---

## 10. Open questions

1. **Charge amounts** — does StarRez hold a damage/charge price list the app can show as an estimate, or is the chargeable flag qualitative for now?
2. **Resident acknowledgement** — what makes the acknowledgement binding for an institution, and does it vary by region?
3. **Resident mode** — is the constrained hand-off enough, or does resident-entered data need separate consent?
4. **Languages** — do residents need the summary and acknowledgement in languages other than the RA's?
5. **Supervisor role** — is the Supervisor/Hall Director tier in this release or a fast follow?
6. **Canned descriptions** — who owns and maintains the per-fixture description lists in StarRez Web, since these lists carry the consistency of the data?

---

## 11. Design inspiration

The resident-facing patterns draw on familiar co-living and student-housing apps: OYO Life's few-tap service requests and mobile sign-off, and coliving.com's move-in/move-out issue reporting with photos, attributed comments, and dispute handling. The difference here is the primary user: an RA doing repetitive operational work at speed. The app borrows the clarity and the resident-trust patterns of those apps while optimising the core loop for throughput and clean, structured data — in keeping with StarRez's aim of saving staff time and reducing administrative burden.

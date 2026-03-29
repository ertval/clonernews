# Ticket Tracker — clonernews

> **Status Key:**
> `[ ]` To Do
> `[-]` In Progress / Review
> `[x]` Done

This file strictly tracks the execution of the implementation plan and handles the DRI (Directly Responsible Individual) bindings.

## Phase 0 — Shared Kick-off
- [x] **T0-1:** Project Scaffold (Dev 1)
- [x] **T0-2:** Core Contracts & Entities (Dev 1)
- [x] **T0-3:** Shared Utilities (Dev 2)

## Track A — Core, Use Cases, All Tests & Delivery
*Owner: Dev 1*
- [-] **TA-1:** HN API Adapter (validated; cache adapter remains Track C scope)
- [-] **TA-2:** List Items Use Case (implemented and validated; awaiting TA-1, TC-1, and TC-2 closure)
- [-] **TA-3:** Get Item Use Case (comment tree; implemented and validated; awaiting TA-1 and TC-1 closure)
- [-] **TA-4:** Poll Updates Use Case (implemented and validated; awaiting TA-1 and TC-2 closure)
- [-] **TA-5:** Integration Smoke Tests (implemented and validated in branch; full dependency gate still awaits TC-1 and TC-2 closure)
- [ ] **TA-6:** Audit Traceability Matrix
- [ ] **TA-7:** E2E Audit Test Suite — Functional & General
- [ ] **TA-8:** E2E Audit Test Suite — Bonus
- [ ] **TA-9:** Performance & Accessibility QA
- [ ] **TA-10:** GitHub Pages Deployment

## Track B — Shared Utilities, Design System, Feed & App Shell
*Owner: Dev 2*
- [ ] **TB-1:** Design System (CSS Tokens & Global Styles)
- [ ] **TB-2:** Feed View — Tab Navigation & Story List
- [ ] **TB-3:** Infinite Scroll / Load More
- [ ] **TB-4:** App Shell, Routing & Responsive Layout

## Track C — Infra Utilities & Feature Views
*Owner: Dev 3*
- [ ] **TC-1:** Cache Adapter
- [ ] **TC-2:** Throttle Utility
- [ ] **TC-3:** Post Detail View — Story & Job
- [ ] **TC-4:** Comments Tree (Nested/Recursive)
- [ ] **TC-5:** Live-Data Notification Banner
- [ ] **TC-6:** Poll View (Pollopts)

---

**Notes:**
- Before starting a ticket, change `[ ]` to `[-]` and optionally note the working branch next to the ticket name.
- Upon merging to main, change `[-]` to `[x]`.
- Phase 0 scaffold has been bootstrapped in the workspace, including the starter README and shared utility tests.
- TA-1 is currently test-backed and formatting-clean, but it intentionally uses a placeholder cache adapter until TC-1 is implemented.

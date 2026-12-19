# BriefReady

**BriefReady** is a zero-login client brief review, scope alignment, and delivery verification workspace built for agencies, freelancers, and product teams. It converts vague client project prompts—alongside optional screenshots, wireframes, or PDF briefs—into structured project briefs, hidden-dependency audits, shareable client sign-off links, visual question sheets, and post-build verification checks across an ordered multi-round workflow.

---

## Demo Access (Zero-Login Ready)

- **Open Access:** BriefReady requires **no sign-in, credentials, or database setup**—open the app and start using it immediately.
- **Quick Judge Demo:** Click **Quick Judge Demo** in the top banner to load a complete end-to-end scenario (messy client prompt, hidden dependencies added to scope, approved client sign-off lock, and post-build audit) in one click.
- **Isolated Example Use Sandbox:** Click **Example Use** below the BriefReady logo to test built-in client scenarios separately without affecting your **Client Intake** workspace.

---

## Complete Feature List

1. **Multimodal Client Intake (`Client Intake`)**
   - Accepts raw client emails/chat prompts plus drag-and-drop PNG, JPG, WEBP, GIF images or PDF briefs (up to 8 MB).
   - Single-use Round 1 analysis lock prevents accidental overwrite of Round 1 scope, with a clear inline instruction note (`Note: 1st remove 1st workspace or open new tab`) and one-click **Reset Workspace**.
2. **Divided Half-Page Slide Workflow (`Slides 1–6`)**
   - Keeps Client Intake clean and organizes every analyzed round into focused slides:
     - **Slide 1 — Scope & Risks:** Quoted original request, Confirmed Requirements, Unclear Wording & Ambiguities (with High/Medium risk severity), and Missing Decisions (scope gaps).
     - **Slide 2 — Audit & Deliverables:** Hidden technical prerequisites via **Scope & Dependency Audit** (grounded in exact client quotes with one-click *Add to Scope*), interactive Deliverables Checklist (check, inline-edit, add, delete), and inline-editable Client Questions.
     - **Slide 3 — Recheck Steps:** Interactive 3-step verification checklist (`Confirm`, `Missing`, `Recheck`) with persistent checkbox state and formal round acknowledgment.
     - **Slide 4 — Post-Build Audit:** Compares a staging/live website URL (via `/api/inspect-url`) or pasted HTML/feature list against approved deliverables, flagging each requirement as `Covered`, `Partial`, or `Missing` with manual override support and Markdown audit export.
     - **Slide 5 — Question Image (or Final Email in Round 3):** Generates a high-DPI downloadable/copyable PNG summary sheet (`briefready-client-questions-image-{round}.png`) listing confirmed scope, ambiguities, missing decisions, and numbered follow-up questions.
     - **Slide 6 — Email & Reply:** Editable formal client email subject/body tailored to the active round, plus a **Upload Client Answers** modal to submit text or image/PDF replies and append **Round 2** and **Round 3 (All Confirmed)** without erasing history.
3. **Shareable Client Sign-Off Link & Live Cross-Device Sync**
   - Generates a live `?signoff=` URL (`lz-string` snapshot + server-backed `signoffId` sync via `/api/signoff`) and an interactive **Client View Preview**. Clients can approve/unapprove deliverables, leave inline comments, answer remaining open questions directly in the browser, and lock scope approval with a timestamp that syncs automatically back into the agency workspace across tabs and devices.
   - Slide 2 also includes a one-click **Apply Answers to Round 2/3** button whenever a client submits inline question answers via the Sign-Off view.
   - Malformed or truncated `?signoff=` URLs display a clean recovery alert instead of crashing.
4. **Export & Persistence**
   - **Copy Brief to Clipboard** (Markdown), **Download `.md`** file export, **Copy Follow-Up Email**, and **Download Question Sheet PNG**.
   - Client-side `localStorage` persistence (`briefready-workspace-v1`) preserves workspace view, engine preference, rounds, deliverables, Recheck Steps checkboxes, customized email drafts, and Example Use state across refreshes.
5. **Dual Analysis Engine (Gemini AI + Local Scope Parser Fallback)**
   - Uses server-side `@google/genai` (Interactions API) with automatic timeout handling and seamless fallback to a deterministic local parser (`parseBriefLocally` / `updateBriefLocally`) when no API key is configured or an upstream call times out.
6. **Input & Error Hardening**
   - Validates empty input, minimum character length, gibberish/keyboard-mash text, oversized/unsupported attachments, and invalid or private-network URLs with clear recovery actions.

---

## Technical Architecture & Implementation Summary

- **Frontend (`src/`):** React 19, TypeScript, Vite, Tailwind CSS v4 (`@custom-variant dark` Light/Dark card toggle over dark geometric backdrop), `lucide-react` icons, and `motion` transitions.
  - `src/App.tsx`: Manages isolated `intake` and `example` workspaces, divided slide routing (`Slide 1–6`), Round 1 lock guards, URL `?signoff=` hydration, and `localStorage` synchronization.
  - `src/components/`: Modular views for `TopBar`, `BriefOutput`, `ScopeDependencyAuditPanel`, `ConfirmRecheckSlide`, `PostBuildVerificationAudit`, `ClientAnswerModal`, and `ClientSignoffView`.
  - `src/utils/`: Deterministic local brief parser (`localBriefParser.ts`), scope dependency analyzer (`scopeDependencyAudit.ts`), post-build verifier (`postBuildVerification.ts`), Canvas PNG renderer (`questionSheetImage.ts`), LZ URL codec (`signoffCodec.ts`), input validator (`inputValidation.ts`), and `localStorage` persistence (`workspaceStorage.ts`).
- **Backend (`server.ts`):** Express server (port `3000`) serving Vite middleware in development and `dist/` in production, exposing:
  - `GET /api/health` — returns server health and whether `GEMINI_API_KEY` is configured.
  - `POST /api/analyze-brief` — analyzes raw text and optional image/PDF attachments via `@google/genai` (`ai.interactions.create`) with structured JSON normalization and local parser support.
  - `POST /api/update-brief` — merges client Round 2/3 replies into the prior brief without losing existing context.
  - `POST /api/inspect-url` — safely fetches public `http`/`https` pages (blocking localhost/private IP ranges and enforcing a 6s timeout), strips markup, and extracts page title, meta description, and readable content for Slide 4 verification.
  - `POST /api/signoff` & `GET /api/signoff/:sid` — zero-login cross-device synchronization store for shareable `?signoff=` client approvals, inline answers, and scope lock timestamps (paired with the URL snapshot fallback).

---

## Improvements Completed After Round 2 & Honest Scope Boundaries

### Key Improvements Delivered
1. **Post-Build Website vs. Brief Verification Check:** Dedicated audit on **Slide 4 (Post-Build Audit)** that inspects a live/staging website URL (via `/api/inspect-url`) or pasted webpage HTML/feature list against every approved deliverable, scoring each item as `Verified`, `Partial`, or `Missing` with evidence snippets, manual overrides, and audit export.
2. **Reference-Grounded Scope & Dependency Checker:** **Slide 2 (`Scope, Conflict & Dependency Audit`)** flags hidden technical dependencies, delivery constraint compression (urgent/tight budget vs. complex scope), technical contradictions, and shifting Round 2+ requests that conflict with Round 1's established scope boundaries—all grounded in exact client quotes with one-click *Add to Scope*.
3. **Shareable Client Sign-Off Link with Inline Approvals & Answers:** Generates a `?signoff=` link (plus live **Client View Preview**) where clients can answer remaining open questions inline, approve/unapprove individual deliverables with item comments, and lock scope sign-off with their name and timestamp.

### What Is Intentionally Left Out (Current Limitations)
- **No Hosted Database or User Accounts:** All workspace history and Round 1 locks live in browser `localStorage` (`zero-login` by design so judges and users can test immediately without credentials). Clearing browser data or opening a private window starts a fresh workspace.
- **Snapshot-Based Sign-Off Links:** `?signoff=` URLs encode the brief snapshot directly in the URL query string using `lz-string` rather than syncing through a central backend database.
- **URL Inspector Restrictions:** `/api/inspect-url` blocks private/local network addresses and cannot bypass login-gated or bot-protected websites; users can paste raw page HTML or text directly into Slide 4 as a fallback.

---

## Testing Details

- **Automated Test Suite (`npm test`):** Verified deterministic test coverage via `npm test` (`tsx --test tests/*.test.ts`) across input validation, Round 1–3 brief parsing, quote-grounded dependency/shifting-conflict auditing, post-build website verification, and LZ sign-off codec round-tripping + malformed payload safety.
- **Static Typecheck & Build Verification:** Verified zero TypeScript errors via `npm run lint` (`tsc --noEmit`) and clean production bundling via `npm run build` (`vite build`).
- **API & Fallback Verification:** Exercised `/api/health`, `/api/analyze-brief`, `/api/update-brief`, `/api/inspect-url`, and `/api/signoff` against empty payloads, missing optional fields, and upstream Gemini timeout fallback behavior.
- **Core User Journeys Tested:**
  - Empty, `<10` char, and gibberish/keyboard-mash intake rejection with actionable error prompts.
  - Drag-and-drop image/PDF intake validation (type & 8 MB limit).
  - Single-use Round 1 lock enforcement + instruction note in both Client Intake and Example Use.
  - Full Round 1 → Slide 1–6 navigation → Client Sign-Off preview & approval lock → Post-Build Audit (including 0-deliverable empty state) → Round 2 & Round 3 (`All Confirmed`) progression.
  - Malformed `?signoff=` URL recovery banner and **Quick Judge Demo** one-click hydration.

---

## Product Roadmap & Future Development Plan

1. **Phase 1 — Cloud Workspaces & Team Access:** Optional sign-in (Firebase Auth / OAuth) with persistent multi-project workspaces so agencies can manage multiple active clients simultaneously without resetting local state.
2. **Phase 2 — Agency Stack Integrations:** Export approved deliverables and dependency audits directly into Linear, Jira, Trello, or Notion, plus automated Slack/email notifications when a client locks sign-off.
3. **Phase 3 — Multi-Page PDF Proposals & Version Diffing:** Server-rendered branded PDF brief exports, side-by-side scope diffing between Round 1 and Round 3, and reusable agency prompt templates by project vertical.

---

## Disclosures (Libraries, APIs & AI Tools)

- **Frameworks & Open-Source Libraries:** React 19, Vite, Express, TypeScript, Tailwind CSS v4, `lucide-react`, `motion`, `lz-string`, `dotenv`, `tsx`.
- **APIs & AI Models:** `@google/genai` SDK (server-side Gemini Interactions API via `/api/analyze-brief` and `/api/update-brief`, paired with a deterministic local scope parser fallback).
- **AI Development Tools:** AI coding assistance in Google AI Studio Build was used alongside manual architecture, debugging, and verification during the hackathon window.

---

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. (Optional) Configure Gemini AI by copying `.env.example` to `.env` and adding your key:
   ```bash
   cp .env.example .env
   ```
   > Note: The built-in **Local Scope Parser** works automatically out of the box even if `GEMINI_API_KEY` is not set.

3. Start the development server (runs on port `3000`):
   ```bash
   npm run dev
   ```

4. Build and run in production:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

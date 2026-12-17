# BriefReady

**BriefReady** is a zero-login, database-free client brief review and scope refinement web application built for agencies, freelancers, and product teams. It converts vague client project prompts—alongside optional screenshots, wireframes, or PDFs—into structured, actionable project briefs through an ordered, non-erasing multi-turn workflow.

## Key Features

- **Zero-Friction Access:** Runs completely without authentication or database setup so reviewers can test immediately.
- **Multimodal Intake:** Paste raw client requests, load built-in sample prompts, or drag-and-drop PNG/JPG/WEBP images and PDF briefs.
- **Structured 6-Part Brief Output:**
  1. **Quoted Original Request** — preserves raw client input and attachment metadata.
  2. **Confirmed Requirements** — full-green card highlighting explicit scoped features.
  3. **Unclear Wording & Ambiguities** — flags vague phrases (`"fast"`, `"cool animations"`, `"ASAP"`) with scope-risk explanations.
  4. **Missing Decisions (Scope Gaps)** — full-gray card surfacing unmade payment, hosting, CMS, and timeline choices.
  5. **Interactive Deliverables Checklist** — check/uncheck items, edit text inline, add new items, or delete items.
  6. **Client Questions to Ask** — inline-editable follow-up questions with add/remove controls.
- **Confirm, Missing & Recheck Instructions:** Interactive 3-step verification guide before client outreach.
- **Shareable Client Summary Image (Max 2 Rounds):** Generates a high-DPI downloadable PNG image containing confirmed scope, all missing decisions, unclear items, and recheck questions.
- **Formal Client Email Drafts:** Editable subject and formal email body tailored to Round 1, Round 2, and Round 3 confirmation, ready to pair with the summary image.
- **Ordered Multi-Turn History:** Uploading client answers appends Round 2 and Round 3 below previous rounds without erasing history, finishing with an **All Confirmed** state on Round 3.
- **Dual Engine Support:** Powered by server-side Gemini AI (`@google/genai`) with an automatic local scope parser fallback so the app works reliably even without an API key configured.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Motion
- **Backend:** Express (`server.ts`), Vite middleware in development
- **AI SDK:** `@google/genai` (server-side only via `/api/analyze-brief` and `/api/update-brief`)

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

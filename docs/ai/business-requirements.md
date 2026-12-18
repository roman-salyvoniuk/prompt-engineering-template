# GameLibrary: Antigravity AI Business Requirements

## 1. General Information

- **Feature Name**: Antigravity AI Integration (Curator & Taste Lab + Command Copilot)
- **Parent Application**: GameLibrary (React 19 + TypeScript frontend, FastAPI backend)
- **AI Provider**: Google AI Studio (Gemini Interactions API via `google-genai`)
- **Version**: 1.0
- **Status**: Active Specification

### 1.1 Feature Overview

GameLibrary tracks a verified global catalog of 2,279 video games alongside personal play statuses, 1-10 ratings, favorites, notes, and collection statistics. The Antigravity AI integration embeds catalog-grounded intelligence directly into existing GameLibrary views and introduces a dedicated discovery lab instead of adding a standalone floating chatbot widget.

The integration combines two capabilities:
1. **Antigravity Curator & Taste Lab**: A dedicated `AI Lab` view for cross-media mood recommendations, a `Gamer DNA Dossier` on `ProfilePage` (`Stats`), and `Antigravity Field Notes` on `GameDetailsPage`.
2. **Antigravity Command Copilot**: An opt-in natural-language layer inside the `Ctrl+K` command palette (`CommandSearchDialog`) that executes structured UI actions, offers explicit confirmation buttons for library mutations, and answers open-ended non-gaming requests.

---

## 2. Business Goals

- Transform catalog metadata (`backend/data/games.json`) and personal play history (`backend/data/libraries.json`) into grounded recommendations, taste profiles, and fit verdicts.
- Deliver immediate discovery value to unauthenticated guests while giving signed-in users tenant-isolated personalization (Match Scores, Gamer DNA dossiers, backlog picks, and library parallels).
- Allow users to navigate, filter the catalog, toggle themes, queue library additions, and ask open non-gaming questions from `Ctrl+K` without adding latency to instant local search.
- Mirror the user's prompt language (such as Ukrainian or English) automatically while keeping GameLibrary's English interface chrome unchanged.
- Preserve GameLibrary's editorial design language (Warm Gallery Paper & Crimson in Light mode; Carbon Black & Crimson in Dark mode) and strict backend-only secret management.

---

## 3. Problem Statement

Players managing a large catalog and growing personal backlog face three recurring gaps:
- Traditional genre and platform filters do not capture mood, session length, or cross-media references (books, films, albums, or evening energy level).
- Collection counters alone do not explain a player's taste patterns, blind spots, or which neglected `want_to_play` title deserves attention next.
- Power users need fast natural-language control over catalog filters, view navigation, and theme switching alongside quick off-topic prompts without leaving the app.

Antigravity addresses these gaps by grounding every game recommendation in real `games.json` records and scoping every personal insight strictly to the signed-in user's own library.

---

## 4. Feature Scope

### 4.1 In Scope

- **AI Lab (Vibe & Reference Matcher)**:
  - Dedicated 4th navigation view (`AppView = "ai_lab"`) accessible from desktop and mobile `Navbar`, the application footer, and `Ctrl+K`.
  - Free-text prompt composer (`3` to `500` characters) accepting moods, life contexts, books, films, albums, or session goals.
  - Five clickable preset chips for one-click discovery prompts.
  - Optional controls: `platform` filter (`All` or one of `AVAILABLE_PLATFORMS`), `exclude_library` toggle (default `true` for authenticated users), and `tone` toggle (`"editorial"` or `"playful"`).
  - Structured response containing `curator_note`, `evening_ritual`, and 3-4 verified `VibeMatchPick` cards with Steam cover artwork, `vibe_tag`, `why_it_fits`, `ideal_session`, `Open title`, and collection actions wired to `useLibrary`.
- **Gamer DNA Dossier & Backlog Reality Check (`ProfilePage` / `Stats`)**:
  - Embedded editorial section triggered explicitly via **"Analyze my Gamer DNA"** (never auto-triggered on page load) with a **"Refresh analysis"** action.
  - Controls for `tone` (`"editorial"` or `"roast"`) and `language` (`"auto"`, `"uk"`, or `"en"`).
  - Empty-library guard when `stats.total_games === 0`, prompting the user to add games from the catalog without invoking the AI API.
  - Structured dossier displaying `archetype_title`, `archetype_tagline`, `dna_summary`, 3-4 evidence-backed `taste_traits`, 1-2 `blind_spots`, `backlog_verdict`, `next_play_pick` (from the user's `want_to_play` list with `Open title` and `Start playing` actions), and `wildcard_pick` (from outside the user's library with `Open title` and `Add to collection` actions).
- **Antigravity Field Notes (`GameDetailsPage`)**:
  - Embedded on-demand editorial card inside the main content column triggered via **"Generate Antigravity Verdict"**, with an `"auto"`, `"uk"`, or `"en"` language selector.
  - Resets automatically to its idle state when navigating to a different `selectedGameId`.
  - Structured verdict displaying `headline`, `match_score` (`0-100` integer for signed-in users with at least 1 library game; `null` for guests or empty libraries), `match_label`, 2-3 `best_for` bullets, 2-3 `skip_if` bullets, `library_parallels` (authenticated users only), and up to 3 verified `similar_alternatives` that navigate directly to each game's details page.
- **Antigravity Command Copilot (`CommandSearchDialog` / `Ctrl+K`)**:
  - Preserves zero-animation, instant local catalog search while typing.
  - Opt-in AI trigger via **"Ask Antigravity"**, Copilot mode toggle, `Shift+Enter`, or pressing `Enter` on the `"Ask Antigravity about '<query>'"` row when local search returns no matches.
  - Supports site control (`navigate`, `filter_catalog`, `open_game`, `set_theme`, `open_ai_lab`), collection requests (`add_to_library`), game discovery/comparisons, and open non-gaming questions.
  - Lightweight in-dialog context retaining up to 3 recent `{ query, reply }` turns in local React state with a one-click `Clear` button.
- **Configuration Introspection & Setup Notice**:
  - `GET /api/ai/status` exposes `{ configured, model }` (never the API key) so `AiSetupNotice` renders clear setup instructions when `GEMINI_API_KEY` is missing.

### 4.2 Out of Scope

- Persistent multi-turn chat transcripts saved to disk or across sessions.
- Floating bottom-right chatbot bubbles or violet/purple AI gradients.
- Multimodal generation (image, audio, or video output).
- AI edits to `backend/data/games.json` or automatic mutations to `backend/data/libraries.json` without an explicit user click.
- Replacing instant local catalog search in `Ctrl+K` with LLM calls.
- Direct browser-to-Gemini network calls or exposing `GEMINI_API_KEY` in frontend bundles.

---

## 5. Target Users & Access Rules

| Feature / Endpoint | Unauthenticated Visitor (Guest) | Authenticated User |
|--------------------|----------------------------------|--------------------|
| **AI Status** (`GET /api/ai/status`) | Allowed; displays configuration status and active model name. | Allowed; displays configuration status and active model name. |
| **AI Lab: Vibe Matcher** (`POST /api/ai/vibe-match`) | Allowed; receives verified catalog picks. Clicking `Add to collection` opens `AuthModal`. | Allowed; `exclude_library` defaults to `true` so owned titles are skipped unless unchecked. Can add or update library entries directly. |
| **Gamer DNA Dossier** (`POST /api/ai/gamer-dna`) | Blocked (`ProfilePage` guest guard on UI; `401 Unauthorized` on API). | Allowed when `total_games >= 1` using strictly tenant-isolated library records. Empty libraries display a catalog CTA without calling the API. |
| **Antigravity Field Notes** (`POST /api/ai/games/{game_id}/verdict`) | Allowed; receives editorial brief (`match_score: null`, `library_parallels: []`, verified alternatives). | Allowed; receives personalized `match_score` (`0-100`) and `library_parallels` when library has >= 1 game, otherwise falls back to editorial brief. |
| **Command Copilot** (`POST /api/ai/command`) | Allowed for general Q&A, discovery, and UI navigation/theme/filter actions. Clicking an `add_to_library` action opens `AuthModal`. | Allowed for all modes; clicking an explicit `add_to_library` confirmation button adds the game to the user's library via `useLibrary`. |

---

## 6. Functional Requirements

| ID | Title | Description |
|----|-------|-------------|
| **FR-AI-01** | AI Status Check | The system shall expose `GET /api/ai/status` returning `{ configured: bool, model: str }` without revealing `GEMINI_API_KEY` or partial secrets. |
| **FR-AI-02** | Vibe & Reference Matching | The system shall accept a 3-500 character prompt, optional `platform`, `exclude_library`, and `tone` via `POST /api/ai/vibe-match` and return a `curator_note`, `evening_ritual`, and 3-4 verified catalog picks. |
| **FR-AI-03** | Strict Catalog Grounding | The backend shall pre-filter `backend/data/games.json` into a compact candidate pool, constrain Gemini selections to candidate IDs, hydrate full `GameResponse` records from `GameRepository`, and drop any unrecognized `game_id` before responding. |
| **FR-AI-04** | Gamer DNA Dossier | For authenticated users, `POST /api/ai/gamer-dna` shall analyze only the caller's library entries and return archetype metadata, evidence-backed `taste_traits`, `blind_spots`, `backlog_verdict`, an optional `next_play_pick` from `want_to_play`, and an optional `wildcard_pick` outside the user's library. |
| **FR-AI-05** | On-Demand Game Verdict | `POST /api/ai/games/{game_id}/verdict` shall verify `game_id` exists (`404 Not Found` otherwise) and return `headline`, optional `match_score`, `match_label`, `best_for`, `skip_if`, `library_parallels`, and up to 3 verified `similar_alternatives`. |
| **FR-AI-06** | Command Copilot Execution | `POST /api/ai/command` shall classify queries into `"action"`, `"discovery"`, or `"general"` mode, return concise text in the user's language, validated typed `AiAction` objects, and 0-3 verified `referenced_games`. |
| **FR-AI-07** | Safe Action Execution Policy | The frontend shall auto-execute non-destructive UI actions (`set_theme`, `navigate`, `filter_catalog`, `open_game`, `open_ai_lab`) flagged `auto_execute: true` with a `sonner` toast confirmation, while `add_to_library` shall always carry `auto_execute: false` and require an explicit button click. |
| **FR-AI-08** | Language Mirroring | Free-text endpoints (`vibe-match`, `command`) shall respond in the language of the user's prompt. `gamer-dna` and `game-verdict` shall honor `language` (`"auto"`, `"uk"`, `"en"`), with `"auto"` selecting Ukrainian when user notes or username contain Cyrillic characters and English otherwise. |
| **FR-AI-09** | Four UI States & Setup Guidance | Every AI surface shall implement idle/empty, loading, error (with retry), and success states, plus an editorial setup notice (`AiSetupNotice`) when `configured === false`. |
| **FR-AI-10** | Tenant Isolation & Catalog Immutability | All personalized AI prompts shall read exclusively from the authenticated token's `user_id` via `LibraryRepository` and shall never mutate `backend/data/games.json`. |
| **FR-AI-11** | Post-Generation Reasoning Traces | Every AI Flow response (`vibe-match`, `gamer-dna`, `game-verdict`, `command`) shall include an inspectable post-generation/evaluation `reasoning` trace (plus optional Gemini `thought_summary` from `thinking_summaries="auto"`), surfaced cleanly in `AiReasoningBlock`. |
| **FR-AI-12** | Golden Dataset Benchmarking | The backend shall ship a curated Golden Dataset (`backend/benchmarks/golden_dataset.json`) and benchmark runner (`backend/scripts/benchmark_ai.py`) evaluating retrieval recall, grounding, mutation safety, language fidelity, and post-evaluation reasoning across offline replay and live Gemini execution. |

---

## 7. Business Rules & Security Constraints

- **BR-AI-01 (Catalog Grounding)**: No unverified or hallucinated game title may reach the UI as a catalog card, alternative, or action target; every `game_id` is hydrated from `GameRepository` server-side.
- **BR-AI-02 (Catalog Immutability)**: AI workflows have read-only access to `backend/data/games.json`.
- **BR-AI-03 (Tenant Isolation)**: Client payloads never specify `user_id`. Identity is derived strictly from HMAC-SHA256 bearer tokens via `get_current_user` (strict) or `get_optional_current_user` (guest fallback).
- **BR-AI-04 (No Silent Library Mutations)**: `AddToLibraryAction.auto_execute` is locked to `False` in backend schema validation and service enforcement. Adding a game requires an explicit user click.
- **BR-AI-05 (On-Demand Quota Protection)**: `GamerDnaSection` and `GameVerdictCard` never fire API requests automatically on mount; the user must click the trigger button.
- **BR-AI-06 (Zero-Animation Local Search)**: Typing into `CommandSearchDialog` performs instant local catalog search without animation or AI network requests until the user explicitly invokes Antigravity.
- **BR-AI-07 (Ephemeral Provider Calls)**: All Gemini Interactions API calls pass `store=False` so prompts and user library summaries are not stored as provider-side interaction transcripts.
- **BR-AI-08 (Backend-Only Secrets)**: `GEMINI_API_KEY` is read exclusively by the FastAPI backend from `os.environ` or local `backend/.env`. It is never committed to git, never written by automated agents (enforced by `.agents/scripts/hook_guards.py`), and never exposed in API responses or frontend code.
- **BR-AI-09 (Graceful Upstream Failure)**: Missing keys, HTTP `402` billing/credit depletion, and exhausted transient `503`/`429` fallback chains return HTTP `503 Service Unavailable`, invalid model JSON returns `502 Bad Gateway`, and timeouts return `504 Gateway Timeout`, preventing unhandled HTTP `500` crashes.
- **BR-AI-10 (In-Session Copilot Memory Limit)**: `CommandCopilotPanel` retains at most 3 recent `{ query, reply }` pairs in transient React state, clearable in one click and never written to disk or `localStorage`.

---

## 8. User Stories & Acceptance Criteria

### US-AI-01: Discover Games by Mood or Reference (`AI Lab`)
- **As a** visitor or registered player
- **I want to** describe a mood, session goal, book, film, or album in `AI Lab`
- **So that** I receive 3-4 verified GameLibrary recommendations matching that exact vibe.
- **Acceptance Criteria**:
  - [ ] **Given** I open `AI Lab` from the `Navbar`, **When** I click a preset chip or enter a 3-500 character prompt and submit, **Then** the UI shows a loading state and renders `curator_note`, `evening_ritual`, and 3-4 `VibePickCard` items backed by real `games.json` entries.
  - [ ] **Given** I am signed in with games in my library and `exclude_library` is enabled, **When** I submit a vibe prompt, **Then** my existing library titles are excluded from the candidate pool and each card lets me open game details or add the pick to my library.
  - [ ] **Given** I am a guest, **When** I click `Add to collection` on a `VibePickCard`, **Then** `AuthModal` opens so I can sign in without losing context.

### US-AI-02: Analyze Gamer DNA and Backlog (`ProfilePage` / `Stats`)
- **As an** authenticated user
- **I want to** generate an on-demand Gamer DNA dossier from my library ratings, statuses, favorites, and notes
- **So that** I understand my taste patterns and know which backlog game to play next.
- **Acceptance Criteria**:
  - [ ] **Given** I navigate to `Stats` (`ProfilePage`), **When** the page loads, **Then** no request is sent to `/api/ai/gamer-dna` until I click **"Analyze my Gamer DNA"**.
  - [ ] **Given** my library has 0 games, **When** I view the Gamer DNA section, **Then** an empty-library prompt directs me to browse the catalog and the API is not called.
  - [ ] **Given** my library has at least 1 game, **When** I select a tone (`editorial` or `roast`) and language (`auto`, `uk`, or `en`) and click **"Analyze my Gamer DNA"**, **Then** the dossier displays archetype metadata, `taste_traits`, `blind_spots`, `backlog_verdict`, `next_play_pick` (with `Start playing` updating status to `playing`), and `wildcard_pick` (with `Add to collection`).
  - [ ] **Given** an unauthenticated caller sends `POST /api/ai/gamer-dna`, **When** the backend processes the request, **Then** it responds with `401 Unauthorized`.

### US-AI-03: Generate On-Demand Game Fit Verdict (`GameDetailsPage`)
- **As a** player inspecting a game
- **I want to** request Antigravity Field Notes on `GameDetailsPage`
- **So that** I can judge whether the game fits my taste and explore verified alternatives.
- **Acceptance Criteria**:
  - [ ] **Given** I open `GameDetailsPage`, **When** the page renders, **Then** the verdict card starts in an idle state without invoking `/api/ai/games/{game_id}/verdict`.
  - [ ] **Given** I am signed in with library entries, **When** I click **"Generate Antigravity Verdict"**, **Then** the card renders `headline`, a `0-100` `match_score`, `match_label`, `best_for`, `skip_if`, `library_parallels`, and clickable `similar_alternatives`.
  - [ ] **Given** I am a guest (or have 0 library games), **When** I generate a verdict, **Then** `match_score` is `null`, `library_parallels` is empty, and an editorial brief with verified alternatives is displayed.
  - [ ] **Given** a verdict is visible for Game A, **When** I click one of its `similar_alternatives` (Game B), **Then** `GameDetailsPage` opens Game B and resets the verdict panel cleanly to its idle state.

### US-AI-04: Control GameLibrary via `Ctrl+K` Command Copilot
- **As a** power user
- **I want to** issue natural-language commands inside `Ctrl+K` (such as switching theme or filtering the catalog)
- **So that** I can navigate and filter GameLibrary from any screen without breaking instant local search.
- **Acceptance Criteria**:
  - [ ] **Given** I open `Ctrl+K` and type a title query, **When** I do not invoke Copilot, **Then** local catalog results appear instantaneously with zero animation and zero `/api/ai/command` requests.
  - [ ] **Given** I type `"Switch to dark mode"` or `"Show PlayStation RPGs sorted by newest"` and press `Shift+Enter` (or click **"Ask Antigravity"**), **When** the backend returns a safe action with `auto_execute: true`, **Then** the UI applies the theme or Redux `catalogFilters` immediately and shows a `sonner` toast confirmation.

### US-AI-05: Ask Open Non-Gaming Questions in `Ctrl+K`
- **As a** user
- **I want to** ask Antigravity general non-gaming questions (such as a break routine or film pairing) inside `Ctrl+K`
- **So that** the assistant remains useful beyond catalog queries without cluttering the interface.
- **Acceptance Criteria**:
  - [ ] **Given** I submit a non-gaming prompt in `Ctrl+K` Copilot, **When** `POST /api/ai/command` succeeds, **Then** the response uses `mode: "general"`, displays the reply in my prompt language, returns an empty `actions` list, and leaves `games.json` untouched.
  - [ ] **Given** I ask follow-up questions in the same dialog session, **When** I send up to 3 turns, **Then** previous `{ query, reply }` pairs are sent in `history` and clicking `Clear` resets local history immediately.

### US-AI-06: Confirm Library Mutations Safely
- **As a** user asking Copilot to add a game to my backlog
- **I want** library mutations to require an explicit confirmation click
- **So that** AI never modifies my personal collection silently.
- **Acceptance Criteria**:
  - [ ] **Given** I ask Copilot `"Add Hades to my backlog"`, **When** the response contains an `add_to_library` action, **Then** `auto_execute` is `false`, my library is not yet modified, and a clickable confirmation button appears in `CommandCopilotPanel`.
  - [ ] **Given** I am signed in and click the confirmation button, **When** the mutation succeeds, **Then** the game is added to `libraries.json` and `Library` and `Stats` RTK Query caches refresh.
  - [ ] **Given** I am a guest and click the confirmation button, **When** triggered, **Then** `AuthModal` opens instead of firing an unauthorized mutation.

### US-AI-07: Handle Unconfigured Keys and Provider Errors Gracefully
- **As a** developer or user running GameLibrary without a configured Gemini key
- **I want** clear setup guidance and graceful error states
- **So that** the rest of GameLibrary works normally and AI failures never crash the page.
- **Acceptance Criteria**:
  - [ ] **Given** `GEMINI_API_KEY` is not configured on the backend, **When** the frontend queries `GET /api/ai/status`, **Then** it receives `{ configured: false, model: "<default>" }` and displays `AiSetupNotice` referencing `backend/.env` and `backend/config.example.env`.
  - [ ] **Given** an AI endpoint returns `503`, `502`, or `504`, **When** the UI receives the error, **Then** it displays an accessible error state with a retry control while all non-AI catalog and library features continue operating normally.

---

## 9. Non-Functional Requirements

- **NFR-AI-01 (Performance)**: `AiCatalogMatcher` completes candidate pre-filtering in under 15 ms across all 2,279 catalog records. Each Gemini attempt enforces a 14-second timeout (`attempts=1`) within a 42-second total fallback budget. Local `Ctrl+K` typing remains instantaneous.
- **NFR-AI-02 (Security & Privacy)**: All Gemini calls run server-side through FastAPI; keys never enter git or frontend bundles; `store=False` prevents provider-side transcript retention; authenticated library context is isolated by token `user_id`.
- **NFR-AI-03 (Resilience)**: `GeminiClient` automatically falls back from `GEMINI_MODEL` (`gemini-3.5-flash-lite`) via fast `models.generate_content` (`gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`) and `GEMINI_FALLBACK_MODELS` (`gemini-3.1-flash-lite`, `gemini-3.8-flash`, `gemini-4-hydrogen`) on transient timeouts, `503`, or `429` responses.
- **NFR-AI-04 (Visual Cohesion & Accessibility)**: All AI components use GameLibrary's Warm Gallery Paper & Crimson / Carbon Black & Crimson tokens (`--background`, `--card`, `--primary`, `--primary-text`, `Sora`, `Figtree`, `Martian Mono`), avoid purple/violet palettes, honor `prefers-reduced-motion`, and provide keyboard-accessible focus rings across desktop (`1440x900`) and mobile (`390x844`) viewports.
- **NFR-AI-05 (Maintainability & Testability)**: Python modules under `backend/app/` remain under 300 lines, React components under `frontend/src/features/ai/` remain under 250 lines, and automated smoke tests (`TC-AI-01` through `TC-AI-07`) execute deterministically offline via `FakeAiClient`.

---

## 10. High-Level User Flow

```mermaid
flowchart TD
    Start(["Open GameLibrary"]) --> Surface{"Choose AI Surface"}
    Surface -->|"Navbar / Footer"| AiLab["AI Lab: Vibe Matcher"]
    Surface -->|"Stats Page"| ProfileCheck{"Signed In & Games >= 1?"}
    Surface -->|"Game Details"| Verdict["Antigravity Field Notes (On Demand)"]
    Surface -->|"Ctrl+K + Shift+Enter"| Copilot["Command Copilot"]

    ProfileCheck -->|"Guest"| GuestGuard["Profile Guest Guard / 401"]
    ProfileCheck -->|"0 Games"| EmptyCta["Empty Library CTA -> Catalog"]
    ProfileCheck -->|"Signed In & >= 1 Game"| GamerDna["Gamer DNA Dossier (On Demand)"]

    AiLab --> ConfigCheck{"GET /api/ai/status configured?"}
    GamerDna --> ConfigCheck
    Verdict --> ConfigCheck
    Copilot --> ConfigCheck

    ConfigCheck -->|"False"| SetupNotice["Show AiSetupNotice (backend/.env guide)"]
    ConfigCheck -->|"True"| BackendGrounding["FastAPI AiService + Catalog Grounding + Gemini"]

    BackendGrounding -->|"Error 503/502/504"| ErrorState["Editorial Error Banner + Retry"]
    BackendGrounding -->|"200 OK"| RenderResult["Render Verified Picks / Dossier / Verdict / Actions"]

    RenderResult -->|"Safe Action (auto_execute=true)"| AutoUi["Apply Theme / Navigate / Filter + Toast"]
    RenderResult -->|"Library Mutation (add_to_library)"| ConfirmBtn["Explicit User Click"]
    ConfirmBtn -->|"Guest"| AuthModal["Open AuthModal"]
    ConfirmBtn -->|"Signed In"| MutateLib["Update libraries.json + Refresh Cache"]
```

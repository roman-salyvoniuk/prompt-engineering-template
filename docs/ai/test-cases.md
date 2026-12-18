# GameLibrary: Antigravity AI Test Cases

## Environment & Setup

- **Automated Offline Smoke Suite**: Executed from repository root via `test.bat` (or `cd backend; uv run python -m scripts.test_api` in Windows PowerShell). Runs inside `isolated_test_client()` using a temporary `GAMELIBRARY_DATA_DIR` containing a fresh copy of `backend/data/games.json` and empty `users.json` / `libraries.json`. Overrides `get_ai_client` via FastAPI `app.dependency_overrides` with a deterministic `FakeAiClient` (`backend/scripts/ai_test_helpers.py`) so zero external Gemini network calls occur.
- **Golden Dataset AI Flow Benchmark**: Executed via `cd backend; uv run python -m scripts.benchmark_ai --mode offline` (or `--mode live --judge` with valid Gemini billing/credits). Evaluates 18 curated cases (`backend/benchmarks/golden_dataset.json`) across retrieval recall, catalog grounding, mutation safety, language fidelity, and post-generation/evaluation reasoning, producing `backend/benchmarks/latest_report.json`.
- **Manual UI & E2E Testing**:
  - Backend API running on `http://localhost:8001` (Swagger docs at `http://localhost:8001/docs`).
  - Frontend SPA running on `http://localhost:5174`.
  - Live AI scenarios require a valid `GEMINI_API_KEY` in local `backend/.env` (copied from `backend/config.example.env`). Unconfigured scenarios run with `GEMINI_API_KEY` unset.
- **Static Quality Gate**: `check.bat` runs `ruff check`, `ruff format --check`, and `mypy app` on backend, plus `npm run lint`, `npm run format:check`, `npm run type-check`, and `npm run build` on frontend.

---

## 1. Automated Offline Smoke Test Matrix (`backend/scripts/test_api.py`)

All cases below run deterministically offline with `FakeAiClient` injected via `app.dependency_overrides[get_ai_client]`.

| ID | Title | Preconditions | Steps / Input | Expected Status & Assertions |
|----|-------|---------------|---------------|------------------------------|
| **TC-AI-01** | AI Status Configuration Introspection | Isolated test client; `FakeAiClient` configured with active model name (e.g., `gemini-4-hydrogen`) and secret key in env. | 1. Send `GET /api/ai/status` without auth headers. | Returns `200 OK`. JSON body contains `configured: true` and non-empty `model` string. Neither body nor response headers contain `GEMINI_API_KEY` or any secret prefix. |
| **TC-AI-02** | Vibe Matcher Grounding & Hallucination Stripping | Isolated test client; `FakeAiClient` returns 2 valid `game_id`s from `games.json` plus 1 fabricated non-existent `game_id`. Authenticated user owns one catalog title. | 1. Send `POST /api/ai/vibe-match` with `{ "prompt": "Rainy neon noir RPG", "platform": "PC", "exclude_library": true, "tone": "editorial" }` and valid Bearer token.<br>2. Send `POST /api/ai/vibe-match` with `{ "prompt": "ab" }` (< 3 chars). | Step 1 returns `200 OK` with `curator_note`, `evening_ritual`, `model_used`, and `picks` containing only hydrated `GameResponse` records present in `games.json`; the fabricated `game_id` is absent and the user's owned title is excluded from the candidate pool.<br>Step 2 returns `422 Unprocessable Entity`. |
| **TC-AI-03** | Gamer DNA Auth Guard & Tenant-Scoped Dossier | Two isolated users (User A with `completed`, `playing`, and `want_to_play` entries + ratings; User B with a distinct library). `FakeAiClient` returns valid archetype payload referencing User A's `want_to_play` title and an unowned catalog wildcard. | 1. Send `POST /api/ai/gamer-dna` with no `Authorization` header (and again with tampered token).<br>2. Send `POST /api/ai/gamer-dna` with `{ "tone": "roast", "language": "en" }` as User A. | Step 1 returns `401 Unauthorized` for both missing and tampered tokens.<br>Step 2 returns `200 OK` with `archetype_title`, `archetype_tagline`, `dna_summary`, `taste_traits`, `blind_spots`, `backlog_verdict`, hydrated `next_play_pick`, hydrated `wildcard_pick`, and `model_used`. User B's private entries never appear in User A's prompt context or output. |
| **TC-AI-04** | Game Verdict: 404 Guard, Guest vs Authenticated | Isolated test client; valid `game_id` from `games.json`, invalid `missing-game-id`, plus authenticated user with rated/favorited entries. | 1. Send `POST /api/ai/games/missing-game-id/verdict`.<br>2. Send `POST /api/ai/games/{valid_id}/verdict` as guest (`{ "language": "en" }`).<br>3. Send `POST /api/ai/games/{valid_id}/verdict` with User A's Bearer token. | Step 1 returns `404 Not Found`.<br>Step 2 returns `200 OK` with `game_id == valid_id`, `match_score: null`, `library_parallels: []`, non-empty `best_for`/`skip_if`, and hydrated `similar_alternatives` matching `games.json`.<br>Step 3 returns `200 OK` with integer `match_score` in `0..100`, populated `library_parallels`, and verified `similar_alternatives`. |
| **TC-AI-05** | Command Copilot Action Validation & Mutation Safety | Isolated test client; `FakeAiClient` returns a mix of valid `filter_catalog`, an invalid genre/platform filter, an `open_game` with unknown ID, and an `add_to_library` payload attempting `auto_execute: true`. | 1. Send `POST /api/ai/command` with `{ "query": "Add Hades to backlog and filter PC RPGs", "current_view": "catalog", "current_theme": "light", "history": [] }`. | Returns `200 OK`. Unknown `open_game` ID is stripped; invalid `filter_catalog` genre/platform values are sanitized to `null`; `add_to_library` action is hydrated with a real `GameResponse` and strictly enforces `auto_execute: false`. |
| **TC-AI-06** | Command Copilot Non-Gaming Mode & History Limits | Isolated test client; `FakeAiClient` returns `mode: "general"` with empty `actions`. | 1. Send `POST /api/ai/command` with a non-gaming prompt (`"Give me a 20-minute screen break routine"`) and 2 prior `history` turns.<br>2. Send `POST /api/ai/command` with 4 `history` turns.<br>3. Send `POST /api/ai/command` with empty `query: ""`. | Step 1 returns `200 OK`, `mode: "general"`, non-empty `reply`, `actions: []`, and `games.json` remains unmodified.<br>Steps 2 and 3 return `422 Unprocessable Entity`. |
| **TC-AI-07** | Unconfigured Key & Upstream Failure Mapping | Isolated test client with `FakeAiClient` configured to simulate (a) unconfigured state (`configured=False`), (b) upstream `503`/`429` exhaustion, (c) invalid JSON (`502`), and (d) timeout (`504`). | 1. Call `GET /api/ai/status` when unconfigured.<br>2. Call `POST /api/ai/vibe-match` while unconfigured or when upstream fallback fails.<br>3. Trigger malformed provider JSON and timeout simulations. | Step 1 returns `200 OK` with `{ "configured": false, "model": "..." }`.<br>Step 2 returns `503 Service Unavailable`.<br>Step 3 returns `502 Bad Gateway` for invalid JSON and `504 Gateway Timeout` for timeouts. Zero unhandled `500` errors occur. |

---

## 2. Manual UI & End-to-End Test Cases

### 2.1 Navigation & AI Lab (Vibe & Reference Matcher)

| ID | Title | Preconditions | Steps | Expected Result |
|----|-------|---------------|-------|-----------------|
| **TC-AI-UI-01** | AI Lab Navigation Entry Points | App running on `http://localhost:5174`; user is a guest. | 1. Inspect desktop `Navbar`, mobile menu (`390x844`), and application footer.<br>2. Click `AI Lab`. | `AI Lab` renders as the 4th navigation tab without a lock icon and appears in mobile nav and footer. Clicking it sets `currentView = "ai_lab"` and opens `AiLabPage` cleanly for guests and signed-in users alike. |
| **TC-AI-UI-02** | Preset Chips, Filters & Grounded Picks Grid | Backend configured with `GEMINI_API_KEY`; signed-in user with at least 2 library games. | 1. Open `AI Lab`.<br>2. Click one of the 5 preset chips (e.g., *Rainy neon noir*).<br>3. Select platform `PC`, keep `exclude_library` enabled, toggle tone `editorial` / `playful`, and submit. | Prompt populates from the preset chip. Loading skeleton displays during inference. On success, `curator_note`, `evening_ritual`, and 3-4 `VibePickCard` cards render with real Steam cover art, `vibe_tag`, `why_it_fits`, `ideal_session` (mono font), `Open title`, and `Add to collection` / `In collection` buttons. |
| **TC-AI-UI-03** | Guest Collection Guard on Vibe Picks | User is unauthenticated (guest); `AI Lab` shows results. | 1. Click `Add to collection` on any `VibePickCard`. | `AuthModal` opens prompting sign-in or registration. No unauthorized `POST /api/library` call is fired and no crash occurs. |

### 2.2 Gamer DNA Dossier (`ProfilePage` / `Stats`)

| ID | Title | Preconditions | Steps | Expected Result |
|----|-------|---------------|-------|-----------------|
| **TC-AI-UI-04** | On-Demand Trigger & Empty Library Guard | Newly registered authenticated user with 0 games in library. | 1. Navigate to `Stats` (`ProfilePage`) while watching browser Network tab.<br>2. Inspect the Gamer DNA section. | Zero automatic calls to `POST /api/ai/gamer-dna` occur on mount. Section renders an empty-library message directing the user to add games from the catalog instead of calling the AI API. |
| **TC-AI-UI-05** | Gamer DNA Generation, Toggles & Direct Actions | Signed-in user with >= 3 games (including at least 1 `want_to_play` and 1 rated `completed` title). | 1. Open `Stats` (`ProfilePage`).<br>2. Select `Roast` tone and `EN` (or `UK`) language.<br>3. Click **"Analyze my Gamer DNA"**.<br>4. Click `Start playing` on `next_play_pick` and `Add to collection` on `wildcard_pick`. | Dossier renders `archetype_title`, `archetype_tagline`, `dna_summary`, `taste_traits`, `blind_spots`, `backlog_verdict`, `next_play_pick`, and `wildcard_pick`. Clicking `Start playing` updates the library entry status to `playing` and updates `Stats` counters live; clicking `Add to collection` adds the wildcard title to `libraries.json`. Clicking **"Refresh analysis"** re-runs inference cleanly. |

### 2.3 Antigravity Field Notes (`GameDetailsPage`)

| ID | Title | Preconditions | Steps | Expected Result |
|----|-------|---------------|-------|-----------------|
| **TC-AI-UI-06** | On-Demand Verdict, Guest vs Auth & Reset on Navigation | App running; test once as guest and once as signed-in user with library entries. | 1. Open any game's `GameDetailsPage` and inspect Network tab.<br>2. Click **"Generate Antigravity Verdict"**.<br>3. Click one of the returned `similar_alternatives` cards. | No automatic API call runs on page load. Guest verdict displays `Editorial brief` with no numeric `match_score` and no `library_parallels`; signed-in verdict displays a `0-100` Match Score meter and `library_parallels`. Clicking an alternative navigates to that game's `GameDetailsPage` and resets `GameVerdictCard` back to its idle state. |

### 2.4 Antigravity Command Copilot (`Ctrl+K` / `CommandSearchDialog`)

| ID | Title | Preconditions | Steps | Expected Result |
|----|-------|---------------|-------|-----------------|
| **TC-AI-UI-07** | Instant Zero-Animation Local Search Preservation | User on any view; Network tab open. | 1. Press `Ctrl+K`.<br>2. Type `"Witcher"` and observe dialog timing and network requests. | Dialog opens with zero animation. Local catalog results filter instantaneously as the user types, with zero calls to `/api/ai/command`. |
| **TC-AI-UI-08** | Copilot Site Control & Auto-Execute Feedback | User on `AI Lab` or `Game Details` in Light theme. | 1. Press `Ctrl+K`.<br>2. Type `"Switch to dark mode"` and press `Shift+Enter` (or click **"Ask Antigravity"**).<br>3. Re-open `Ctrl+K`, type `"Show PlayStation RPGs sorted by newest"`, and invoke Copilot. | Theme switches to Dark immediately with a `sonner` toast confirmation. Second command navigates to `Catalog`, applies `platform="PlayStation"`, `genre="RPG"`, and `sortBy="release_year_desc"` in Redux `appSlice.catalogFilters`, and shows a confirmation toast. |
| **TC-AI-UI-09** | Explicit Mutation Confirmation for `add_to_library` | Test once as guest and once as signed-in user. | 1. Open `Ctrl+K` and ask `"Add Hades to my backlog"`.<br>2. Verify library before clicking any action button.<br>3. Click the rendered confirmation button in `CommandCopilotPanel`. | Action renders as an explicit confirmation button (`auto_execute: false`) and does NOT modify `libraries.json` automatically. For guests, clicking the button opens `AuthModal`. For signed-in users, clicking adds Hades to the library and refreshes `Library` and `Stats` caches. |
| **TC-AI-UI-10** | Open Non-Gaming Prompt & 3-Turn Session History | App running with configured backend. | 1. Open `Ctrl+K` Copilot and ask `"Give me a 20-minute screen break routine"`.<br>2. Send two follow-up prompts.<br>3. Click `Clear` and reload the browser. | Replies render in `general` mode without catalog mutations. Up to 3 `{ query, reply }` turns are retained in local dialog state for follow-up context. Clicking `Clear` resets history immediately, and no transcript is stored on disk or in `localStorage`. |
| **TC-AI-UI-11** | `open_ai_lab` Handoff with Prompt Prefill | User currently on `Catalog` view. | 1. Open `Ctrl+K` Copilot and issue a prompt that returns an `open_ai_lab` action.<br>2. Execute or click the action pill. | App switches `currentView` to `"ai_lab"` and pre-populates the `AiLabPage` prompt input from `appSlice.aiLabPrefillPrompt`. |

### 2.5 Language Mirroring, Unconfigured State, Themes & Accessibility

| ID | Title | Preconditions | Steps | Expected Result |
|----|-------|---------------|-------|-----------------|
| **TC-AI-UI-12** | Language Mirroring (Ukrainian & English) | Backend configured with `GEMINI_API_KEY`. | 1. Submit a Ukrainian prompt in `AI Lab` and `Ctrl+K` (e.g., `"Порадь атмосферну нуарну гру на вечір"`).<br>2. Submit an English prompt.<br>3. Toggle `UK` and `EN` on `GamerDnaSection` and `GameVerdictCard`. | Antigravity mirrors Ukrainian for Ukrainian prompts and English for English prompts while site navigation labels remain in English. Explicit `UK`/`EN` toggles override `"auto"` detection cleanly. |
| **TC-AI-UI-13** | Unconfigured API Key & Error Resilience | Start backend without `GEMINI_API_KEY` set in `backend/.env` or environment. | 1. Open `AI Lab` and `Ctrl+K` Copilot.<br>2. Attempt a submission or simulate a `503` response.<br>3. Browse `Catalog` and `My Library`. | `GET /api/ai/status` returns `{ configured: false, model: "..." }`. `AiSetupNotice` explains how to configure `GEMINI_API_KEY` in `backend/.env` using `backend/config.example.env`. Errors show a readable banner with retry control while all non-AI features continue functioning normally. |
| **TC-AI-UI-14** | Light/Dark Editorial Cohesion, Viewports & Reduced Motion | App running on `http://localhost:5174`. | 1. Inspect `Navbar`, `AI Lab`, `Stats` (Gamer DNA), `Game Details` (Field Notes), and `Ctrl+K` Copilot in both Light and Dark themes at desktop (`1440x900`) and mobile (`390x844`).<br>2. Enable `prefers-reduced-motion: reduce` and test keyboard focus navigation. | Surfaces adhere strictly to Warm Gallery Paper & Crimson (Light) and Carbon Black & Crimson (Dark) tokens (`Sora`, `Figtree`, `Martian Mono`). Zero purple/violet gradients, zero floating chat widgets, zero horizontal overflow, zero console errors, visible focus rings, and reduced-motion compliance. |

---

## 3. Architecture, Security & Quality Verification Checklist

Before closing any change to the Antigravity AI feature, verify every item below:

- [ ] **Static & Build Gate**: `check.bat` passes with exit code `0` (`ruff check`, `ruff format --check`, `mypy app`, `oxlint`, `prettier --check`, `tsc --noEmit`, `vite build`).
- [ ] **Offline Smoke Suite**: `test.bat` (`uv run python -m scripts.test_api`) passes all existing tests plus `TC-AI-01` through `TC-AI-07` with zero live network calls.
- [ ] **Golden Dataset Benchmark**: `uv run python -m scripts.benchmark_ai --mode offline` passes all 18 Golden Dataset cases (`VM-01..06`, `DNA-01..03`, `GV-01..04`, `CMD-01..05`) with post-evaluation reasoning output.
- [ ] **Post-Generation Reasoning UI**: `AiReasoningBlock` renders reasoning traces cleanly across `AI Lab`, `Gamer DNA`, `Game Verdict`, and `Ctrl+K` Copilot.
- [ ] **File Size Limits**: Every Python module under `backend/app/` is `< 300` lines; every React component under `frontend/src/features/ai/` and modified pages is `< 250` lines.
- [ ] **Strict Layering**: `backend/app/routers/ai.py` delegates exclusively to `AiService` via `Depends(get_ai_service)` and never imports repositories or `GeminiClient` directly.
- [ ] **Catalog Integrity**: `backend/data/games.json` remains valid JSON containing all 2,279 games without truncation or modification.
- [ ] **Secret Hygiene**: Zero hardcoded `GEMINI_API_KEY` values exist anywhere in source code, docs, or git history; `backend/.env` is gitignored and `backend/config.example.env` holds placeholders only.
- [ ] **Documentation Parity**: All endpoints, status codes, and DTO field names in `docs/ai/` match `backend/app/models/ai.py`, `backend/app/routers/ai.py`, and `frontend/src/types/ai.ts` 1:1.

# Design Specification: Antigravity AI Integration for GameLibrary

**Date:** 2026-12-07  
**Status:** Draft (Pending Builder Check & User Approval)  
**Scope:** Full-stack Google AI Studio (Gemini Interactions API) integration combining **Antigravity Curator & Taste Lab** and **Antigravity Command Copilot**.

---

## 1. Intent & Why

GameLibrary already provides a clean editorial catalog of 2,279 games, personal backlog tracking (statuses, 1–10 ratings, favorites, notes), and collection statistics. The user wants to integrate **Antigravity** via Google AI Studio in an engaging, non-generic way rather than adding a standard game-only chatbot window.

By combining an embedded **Curator & Taste Lab** with an agentic **Command Copilot**, AI becomes a native part of the product:
- On existing pages (`Stats`, `Game Details`) and a dedicated `AI Lab` view, Antigravity transforms catalog metadata and personal play history into editorial verdicts, taste profiles, and cross-media mood recommendations.
- Inside the existing `Ctrl+K` command palette, Antigravity acts as a versatile site copilot that can both answer open-ended non-gaming questions and execute structured UI actions on GameLibrary.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **Strict Catalog Grounding:** Every recommended or referenced GameLibrary title must resolve to a real record in `backend/data/games.json` by verified `game_id`. Hallucinated titles or broken IDs are stripped server-side before reaching the UI.
2. **Collection-Aware Personalization with Guest Fallback:** Signed-in users receive personalized Match Scores, Gamer DNA dossiers, backlog picks, and library parallels derived strictly from their own tenant-isolated `libraries.json` entries. Guests can still use `AI Lab`, `Game Details` editorial verdicts, and `Ctrl+K` Copilot without signing in.
3. **Language Mirroring:** Antigravity automatically replies in the language of the user's prompt (e.g., Ukrainian or English), while site navigation and UI chrome remain aligned with GameLibrary's existing English interface.
4. **Editorial Visual Cohesion:** All new components use GameLibrary's Warm Gallery Paper & Crimson (light) / Carbon Black & Crimson (dark) design tokens (`Sora`, `Figtree`, `Martian Mono`), respecting `prefers-reduced-motion` and covering all four UI states (loading, error, empty/idle, success).
5. **Security & Architectural Parity:** All Gemini API calls run exclusively through the FastAPI backend (`Routers -> Services -> Clients/Repositories`), API keys never appear in git or frontend bundles, and automated tests run deterministically offline via dependency-injected mock clients.

### Non-Goals
- Persistent multi-turn chat transcripts stored on disk (this is not a chat app).
- Multimodal media generation (image/audio/video generation) in this iteration.
- Allowing AI to modify `backend/data/games.json` or silently mutate a user's personal library without an explicit user click.
- Replacing instant local search in `Ctrl+K` with LLM latency.

### Anti-Goals (Failure Conditions)
- Adding a floating bottom-right chatbot widget or purple/violet AI gradients.
- Hardcoding or committing `GEMINI_API_KEY` anywhere in source files, frontend code, or docs.
- Bypassing `.agents/scripts/hook_guards.py` (which intentionally blocks automated writes to `/.env`).
- Failing ungracefully with HTTP 500 when `GEMINI_API_KEY` is absent or when Gemini returns transient `503`/`429` responses.

---

## 3. Approaches Considered

| Approach | Summary | Trade-offs | Outcome |
|---|---|---|---|
| **1. Antigravity Curator & Taste Lab** | Embedded AI surfaces across `AI Lab` (Vibe & Reference Matcher), `Stats` (Gamer DNA Dossier + Backlog Reality Check), and `Game Details` (Personal Fit Verdict). | Touches multiple screens and adds new UI surfaces, but delivers high product utility grounded directly in catalog and library data. | **Selected (combined)** |
| **2. Antigravity Arcade** | Dedicated mini-game hub with AI as Game Master (Cryptic Clue guessing, Backlog Trial debate, Two-Game Mashup Pitch). | Highest novelty and entertainment value, but less integrated with daily browsing, stats, and collection workflows. | Deferred |
| **3. Antigravity Command Copilot** | Upgrades `Ctrl+K` with natural-language intent parsing, structured site actions (navigate, filter catalog, switch theme, prompt library add), and open non-gaming answers. | Subtler visual presence than a standalone showcase, but handles broad non-gaming requests and power-user site control. | **Selected (combined)** |

**Why Approaches 1 + 3 were chosen:** The user explicitly selected **1 and 3** together. Curator & Taste Lab makes AI visually and editorially integral to GameLibrary's core screens, while Command Copilot fulfills the broader non-gaming interaction and direct site-control experience without creating a conventional chatbot.

---

## 4. Technical Constraints & Recon Findings

1. **Google AI Studio Auth Key (`AQ.` format) & Interactions API:**
   - Verified read-only against `https://generativelanguage.googleapis.com/v1beta/models` (HTTP 200) and the GA Interactions API (`POST /v1/interactions`).
   - Backend will use the official `google-genai>=3.5.0` Python SDK (`client.interactions.create` with `store=False` and `response_format` JSON Schema derived from Pydantic v2 models).
   - **Transient High-Demand Resilience (Agent Call):** Live recon showed `gemini-4-hydrogen` can return transient `503 service_unavailable` during demand spikes. Therefore, `GeminiClient` will default to `GEMINI_MODEL` (`gemini-4-hydrogen`) and automatically fall back in order through `gemini-3.8-flash` and `gemini-3.5-flash-lite` on `503`/`429` errors, with a 25-second per-attempt timeout (45-second total budget).
2. **Secret Management & Hook Guard Compliance (Agent Call):**
   - `.agents/scripts/hook_guards.py` blocks agent writes to any path containing `/.env`. We will not modify or bypass this guard.
   - Backend adds `python-dotenv>=1.0.1` and loads `backend/.env` automatically at startup (if present) alongside standard `os.environ` lookup for `GEMINI_API_KEY` and optional `GEMINI_MODEL`.
   - Repository provides `backend/config.example.env` (safe template name) and setup docs. The user creates `backend/.env` locally with one command before starting live AI calls (and is advised to rotate the key in AI Studio after setup since it was shared in chat).
   - `GET /api/ai/status` exposes `{ configured: bool, model: str }` (never the key) so the UI renders a clear setup banner if `GEMINI_API_KEY` is missing.
3. **Catalog Shortlisting Pipeline (Agent Call):**
   - `backend/data/games.json` contains 2,279 games. Sending all full descriptions per request is slow and unnecessary.
   - `AiCatalogMatcher` runs a deterministic Python pre-filter (<15 ms) that scores candidates by token/keyword match across title, developer, genres, platforms, and descriptions, expands mood/theme cues into genre weights, and injects a balanced set of cross-genre staples to yield a **90-game compact candidate pool** formatted as `id | title (year) | genres | platforms | dev | brief_desc`.
   - Gemini selects only from the provided candidate IDs; `AiService` then hydrates full `GameResponse` objects from `GameRepository` and drops any unrecognized ID.
4. **Catalog Filter State Lifting (Agent Call):**
   - Currently [useCatalogFilters.ts](file:///f:/prompt-engineering-template/frontend/src/hooks/useCatalogFilters.ts) keeps `search`, `genre`, `platform`, `sortBy`, and `page` in component-local `useState`.
   - To allow `Ctrl+K` Copilot to apply catalog filters from any screen, catalog filter state will move into [appSlice.ts](file:///f:/prompt-engineering-template/frontend/src/store/slices/appSlice.ts) (`catalogFilters`, `applyCatalogFilters`, `resetCatalogFilters`), with `useCatalogFilters` acting as a Redux-backed hook preserving its exact return interface for `CatalogPage`.
5. **Authentication Behavior on Mixed Endpoints (Agent Call):**
   - Add `get_optional_current_user` in `backend/app/dependencies.py`: if `Authorization` header is absent or invalid/stale, returns `None` rather than failing guest-accessible AI routes (`vibe-match`, `game-verdict`, `command`).
   - `/api/ai/gamer-dna` uses strict `Depends(get_current_user)` and returns `401 Unauthorized` for guests.
6. **File Size & Quality Gates:**
   - Python modules stay under 300 lines and pass `uv run ruff check app`, `uv run ruff format --check app`, and `uv run mypy app`.
   - React components stay under 250 lines and pass `npm run lint`, `npm run format:check`, `npm run type-check`, and `npm run build`.
   - Smoke tests in `backend/scripts/test_api.py` pass via `test.bat` with zero live network calls by overriding `get_ai_client` with a deterministic `FakeAiClient`.

---

## 5. Feature Specifications

### 5.1 Feature A: Vibe & Reference Matcher (`AI Lab` View)
- **Entry Points:** New 4th navigation item `AI Lab` in desktop & mobile `Navbar`, footer link, and `Ctrl+K` quick actions (`AppView = "ai_lab"`). Accessible to both guests and signed-in users.
- **User Inputs:**
  - Free-text prompt (`min 3`, `max 500` chars): accepts any mood, life situation, book, movie, album, or play-session goal.
  - 5 clickable preset chips (e.g., *Rainy neon noir*, *2-hour unwind after work*, *Loved Dune / sci-fi epic*, *Cozy tactical focus*, *Chaotic arcade adrenaline*).
  - Optional filters: `platform` (`All` or one of `AVAILABLE_PLATFORMS`), `exclude_library` boolean (default `true` when authenticated), `tone` (`"editorial" | "playful"`).
- **API Contract:** `POST /api/ai/vibe-match`
  - Request (`VibeMatchRequest`): `{ prompt: str, platform?: str, exclude_library: bool = True, tone: AiTone = "editorial" }`
  - Response (`VibeMatchResponse`):
    - `curator_note: str` (short opening synthesis)
    - `evening_ritual: str` (1-sentence pairing suggestion: atmosphere, lighting, drink, or session rhythm)
    - `picks: list[VibeMatchPick]` (3–4 verified catalog games), each with:
      - `game: GameResponse`
      - `vibe_tag: str` (2–4 word editorial tag)
      - `why_it_fits: str` (2–3 concrete sentences linking prompt to game)
      - `ideal_session: str` (e.g., `"90 min with headphones"`)
    - `model_used: str`
- **UI Actions:** Each pick card lets the user open full `GameDetailsPage` or directly add/edit collection status via `useLibrary`.

### 5.2 Feature B: Gamer DNA Dossier & Backlog Reality Check (`ProfilePage` / `Stats`)
- **Placement:** Dedicated editorial card section on `ProfilePage` triggered explicitly via **"Analyze my Gamer DNA"** (never auto-triggered on page load to avoid unwanted latency/quota usage). Supports tone switch (`"editorial"` vs `"roast"`) and **"Refresh analysis"**.
- **Empty State:** If `stats.total_games === 0`, displays a crisp prompt directing the user to add games from the catalog instead of invoking the API.
- **API Contract:** `POST /api/ai/gamer-dna` (Auth required -> `401` if guest)
  - Request (`GamerDnaRequest`): `{ tone: Literal["editorial", "roast"] = "editorial", language: Literal["auto", "uk", "en"] = "auto" }` (Agent Call: default `"auto"` detects Ukrainian if notes/username use Cyrillic, otherwise defaults to English; user can toggle `EN` / `UK` cleanly right beside the Analyze button).
  - Response (`GamerDnaResponse`):
    - `archetype_title: str`
    - `archetype_tagline: str`
    - `dna_summary: str`
    - `taste_traits: list[TasteTrait]` (`{ label: str, evidence: str }`, 3–4 items citing real games from user's collection)
    - `blind_spots: list[str]` (1–2 gaps worth exploring)
    - `backlog_verdict: str` (honest or witty assessment of completion rate and backlog)
    - `next_play_pick: GameSuggestion | null` (`{ game: GameResponse, reason: str }` chosen from user's `want_to_play` list when available)
    - `wildcard_pick: GameSuggestion | null` (`{ game: GameResponse, reason: str }` chosen from catalog outside user's library)
    - `model_used: str`
- **UI Actions:** `next_play_pick` offers direct `Open title` and `Start playing` (updates library entry status to `playing`); `wildcard_pick` offers `Open title` and `Add to collection`.

### 5.3 Feature C: Antigravity Field Notes (`GameDetailsPage`)
- **Placement:** On-demand editorial card inside the main content column of `GameDetailsPage`, triggered via **"Generate Antigravity Verdict"**. Resets cleanly when navigating to another `selectedGameId`.
- **API Contract:** `POST /api/ai/games/{game_id}/verdict` (Optional auth; `404` if `game_id` does not exist)
  - Request (`GameVerdictRequest`): `{ language: Literal["auto", "uk", "en"] = "auto" }`
  - Response (`GameVerdictResponse`):
    - `game_id: str`
    - `headline: str`
    - `match_score: int | None` (`0–100`; `None` for guests or users with 0 library games)
    - `match_label: str` (e.g., `"Strong match"`, `"Worth a look"`, or `"Editorial brief"`)
    - `best_for: list[str]` (2–3 items)
    - `skip_if: list[str]` (2–3 items)
    - `library_parallels: list[str]` (references to user's rated/favorited titles; empty for guests)
    - `similar_alternatives: list[AlternativeGamePick]` (up to 3 verified catalog games: `{ game: GameResponse, angle: str }`)
    - `model_used: str`
- **UI Actions:** Clicking any alternative navigates immediately to that game's `GameDetailsPage`.

### 5.4 Feature D: Antigravity Command Copilot (`CommandSearchDialog` / `Ctrl+K`)
- **Behavior Preservation:** Typing in `Ctrl+K` continues to perform zero-animation, instant local catalog search. AI is invoked only when the user clicks **"Ask Antigravity"**, toggles Copilot mode, or presses `Shift+Enter` (or presses `Enter` on the explicit `"Ask Antigravity about '<query>'"` row when no catalog titles match).
- **Broad Capability:** Handles:
  1. **Site Control & Navigation:** e.g., *"Switch to dark mode"*, *"Show PlayStation RPGs sorted by newest"*, *"Open my stats"*, *"Open Elden Ring"*.
  2. **Collection & Discovery:** e.g., *"Add Hades to my backlog"*, *"Recommend a short indie game for tonight"*, *"Compare Witcher 3 and Cyberpunk 2077"*.
  3. **Open Non-Gaming Prompts:** e.g., *"Give me a 20-minute screen break routine"*, *"Suggest a sci-fi movie to match Cyberpunk's tone"*, *"Help me outline a weekend schedule"*.
- **In-Dialog Lightweight Context:** Keeps up to 3 recent `{ query, reply }` pairs in local React state while the user is exploring inside `Ctrl+K`, with a one-click `Clear` button (not persisted to disk).
- **API Contract:** `POST /api/ai/command` (Optional auth)
  - Request (`AiCommandRequest`):
    - `query: str` (`min 1`, `max 500`)
    - `current_view: AppView`
    - `selected_game_id: str | None = None`
    - `current_theme: Literal["light", "dark"]`
    - `history: list[CommandTurn]` (max 3 previous turns)
  - Response (`AiCommandResponse`):
    - `reply: str` (concise answer in user's language)
    - `mode: Literal["action", "discovery", "general"]`
    - `actions: list[AiAction]` (validated discriminated union):
      - `NavigateAction`: `{ type: "navigate", view: AppView, label: str, auto_execute: bool }`
      - `FilterCatalogAction`: `{ type: "filter_catalog", search: str | None, genre: str | None, platform: str | None, sort_by: CatalogSortBy | None, label: str, auto_execute: bool }`
      - `OpenGameAction`: `{ type: "open_game", game_id: str, game: GameResponse, label: str, auto_execute: bool }`
      - `SetThemeAction`: `{ type: "set_theme", theme: Literal["light", "dark"], label: str, auto_execute: bool }`
      - `AddToLibraryAction`: `{ type: "add_to_library", game_id: str, status: PlayStatus, game: GameResponse, label: str, auto_execute: Literal[False] }`
      - `OpenAiLabAction`: `{ type: "open_ai_lab", prefill_prompt: str, label: str, auto_execute: bool }`
    - `referenced_games: list[GameResponse]` (0–3 verified catalog games)
    - `model_used: str`
- **Action Execution Safety Policy (Agent Call):**
  - Pure non-destructive UI actions (`set_theme`, `navigate`, `filter_catalog`, `open_game`) returned with `auto_execute: true` execute immediately with a concise `sonner` toast confirmation, while still displaying the reply/action pill if the user re-opens or stays in the dialog.
  - Any mutation action (`add_to_library`) ALWAYS has `auto_execute: false` and renders as an explicit 1-click confirmation button inside the Copilot panel (if the user is a guest, clicking it opens `AuthModal`).

---

## 6. Architecture & File Map

### Backend (`backend/app/`)
- `types/ai.py`: `AiTone`, `AiLanguage`, `AiCommandMode`, `AiClientProtocol`.
- `models/ai.py`: Pydantic v2 request/response DTOs, discriminated `AiAction` union, and internal Gemini output schemas.
- `utils/config.py`: Safe `.env` loading via `python-dotenv` + environment readers (`get_gemini_api_key`, `get_gemini_models`).
- `utils/gemini_client.py`: `GeminiClient` wrapping `google-genai` `client.interactions.create` with structured JSON output, `store=False`, timeout handling, and fallback model chain.
- `services/ai_catalog_matcher.py`: Deterministic scoring and compact prompt serialization over `GameRepository`.
- `services/ai_service.py`: Domain logic, prompt builders, response validation, `game_id` hydration, and tenant-scoped library summaries.
- `routers/ai.py`: FastAPI router under `/api/ai` injecting `AiService` via `Depends(get_ai_service)`.
- `dependencies.py`: Register `get_optional_current_user`, `get_ai_client`, `get_ai_service`.
- `main.py`: Include `ai.router` under `/api`.

### Frontend (`frontend/src/`)
- `types/ai.ts` & `types/index.ts`: Strict TypeScript mirrors of backend AI DTOs.
- `store/api/aiApi.ts` & `store/store.ts`: RTK Query slice (`getAiStatus`, `vibeMatch`, `analyzeGamerDna`, `getGameVerdict`, `runAiCommand`) with auth header injection.
- `store/slices/appSlice.ts`: Add `"ai_lab"` to `AppView`, lift `catalogFilters` + `aiLabPrefillPrompt`.
- `hooks/useCatalogFilters.ts`: Backed by `appSlice.catalogFilters`.
- `features/ai/`:
  - `AiLabPage.tsx` (Vibe & Reference Matcher view + presets + pick grid)
  - `VibePickCard.tsx` (editorial game pick card with quick library actions)
  - `GamerDnaSection.tsx` (embedded in `ProfilePage`)
  - `GameVerdictCard.tsx` (embedded in `GameDetailsPage`)
  - `CommandCopilotPanel.tsx` (modular Copilot response & action runner rendered inside `CommandSearchDialog`)
- `components/Navbar.tsx`, `components/CommandSearchDialog.tsx`, `App.tsx`: Wire navigation, `AI Lab` view, and Copilot mode.

### Documentation & Verification
- `docs/ai/business-requirements.md`, `docs/ai/architecture.md`, `docs/ai/test-cases.md`.
- `backend/scripts/test_api.py`: Deterministic isolated smoke tests (`TC-AI-01` through `TC-AI-07`) with `FakeAiClient`.
- Live smoke verification against real Gemini API once user configures `GEMINI_API_KEY` (or via process env during verification if permitted).

---

## 7. Left to the Builder

- Exact prompt wording and token-budget tuning inside `ai_service.py` and `ai_catalog_matcher.py`.
- Exact preset chip copy and micro-copy phrasing on `AiLabPage`, `GamerDnaSection`, `GameVerdictCard`, and `CommandCopilotPanel`.
- Internal helper decomposition to ensure every `.py` file stays under 300 lines and every `.tsx` file stays under 250 lines.
- Visual polish (spacing, responsive grids, keyboard shortcuts, focus rings) following existing GameLibrary tokens and `ui-ux-accessibility.md`.

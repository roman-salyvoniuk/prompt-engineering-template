# GameLibrary: Antigravity AI Architecture

## 1. System Overview

The Antigravity AI integration extends GameLibrary's FastAPI backend and React 19 SPA with a backend-proxied Google AI Studio pipeline using the official `google-genai` Python SDK (`Interactions API`). The browser never communicates directly with Gemini and never receives `GEMINI_API_KEY`. Every game recommendation, alternative, and action target is grounded against `backend/data/games.json` on the server before reaching the client.

```mermaid
sequenceDiagram
  autonumber
  participant User
  participant UI as React UI (AI Lab / Profile / Details / Ctrl+K)
  participant Redux as Redux Store (aiApi + appSlice)
  participant Router as FastAPI Router (/api/ai)
  participant Svc as AiService
  participant Matcher as AiCatalogMatcher
  participant Repos as GameRepo & LibraryRepo
  participant Client as GeminiClient (AiClientProtocol)
  participant Gemini as Google AI Studio (/v1/interactions)

  User->>UI: Submit vibe prompt / Gamer DNA / Verdict / Copilot command
  UI->>Redux: Trigger RTK Query mutation with optional Bearer token
  Redux->>Router: POST /api/ai/* (JSON payload)
  Router->>Svc: Delegate via Depends(get_ai_service) + user context
  Svc->>Repos: Load cached catalog & tenant-scoped library entries
  Svc->>Matcher: Pre-filter 2,279 games into compact ~90-game candidate pool
  Matcher-->>Svc: Compact candidate lines (id, title, year, genres, platforms, dev)
  Svc->>Client: generate_structured(prompt, Raw*Output JSON schema)
  Client->>Gemini: interactions.create(store=False, response_format=schema)
  Gemini-->>Client: Structured JSON output (fallback on 503/429)
  Client-->>Svc: Parsed Raw*Output + model_used
  Svc->>Repos: Hydrate verified game_ids & drop unknown/hallucinated IDs
  Svc-->>Router: Validated Response DTO (auto_execute=False on add_to_library)
  Router-->>Redux: 200 OK JSON Response
  Redux-->>UI: Render picks / dossier / verdict / actions + safe auto-execute toast
```

---

## 2. Full-Stack Component Architecture

Antigravity AI follows GameLibrary's strict vertical layering:

- **Backend**: `Routers -> Services -> Clients / Repositories -> Data Stores & External API`. Routers never import `GameRepository`, `LibraryRepository`, or `GeminiClient` directly; all dependencies are wired through `Depends()` factories in `backend/app/dependencies.py`.
- **Frontend**: `UI Components -> RTK Query (aiApi) & Redux Slices (appSlice) -> Custom Hooks (useCatalogFilters, useLibrary)`.

```mermaid
flowchart TD
  subgraph Frontend["Frontend (React 19 + TypeScript + Vite)"]
    AiViews["features/ai: AiLabPage, VibePickCard, GamerDnaSection, GameVerdictCard, CommandCopilotPanel, AiSetupNotice"]
    Shell["Shell & Pages: Navbar, App, CommandSearchDialog, ProfilePage, GameDetailsPage"]
    Hooks["Hooks: useCatalogFilters, useLibrary"]
    AiApi["RTK Query: store/api/aiApi.ts"]
    AppSlice["Redux Slice: store/slices/appSlice.ts (catalogFilters, aiLabPrefillPrompt)"]
  end

  subgraph Backend["Backend (FastAPI + uv)"]
    Deps["dependencies.py: get_current_user, get_optional_current_user, get_ai_client, get_ai_service"]
    AiRouter["routers/ai.py: /api/ai/*"]
    AiSvc["services/ai_service.py: AiService"]
    Matcher["services/ai_catalog_matcher.py: AiCatalogMatcher"]
    GeminiCli["utils/gemini_client.py: GeminiClient"]
    Config["utils/config.py: load_backend_env + model chain"]
    Models["models/ai.py + types/ai.py: Pydantic v2 DTOs & AiClientProtocol"]
  end

  subgraph StorageAndExt["Local Data & External Provider"]
    GamesJson["backend/data/games.json (read-only, 2,279 games)"]
    LibsJson["backend/data/libraries.json (tenant-scoped read)"]
    EnvFile["backend/.env (local secret, gitignored)"]
    GoogleApi["Google AI Studio Interactions API (/v1/interactions)"]
  end

  Shell --> AiViews
  AiViews --> AiApi
  AiViews --> Hooks
  Shell --> AppSlice
  Hooks --> AppSlice
  AiApi --> AiRouter
  Deps --> AiRouter
  AiRouter --> AiSvc
  AiSvc --> Matcher
  AiSvc --> GeminiCli
  AiSvc --> Models
  Matcher --> GamesJson
  AiSvc --> LibsJson
  Config --> EnvFile
  GeminiCli --> Config
  GeminiCli --> GoogleApi
```

### 2.1 File-by-File Layer Mapping

| Side | Layer | File Path | Responsibility | Size Limit |
|------|-------|-----------|----------------|------------|
| **Backend** | Types & Protocols | `backend/app/types/ai.py` | Literal types (`AiTone`, `GamerDnaTone`, `AiLanguage`, `AiCommandMode`, `AppView`, `UiTheme`) and `AiClientProtocol` | < 300 lines |
| **Backend** | Data Models | `backend/app/models/ai.py` | Public Pydantic v2 request/response DTOs, discriminated `AiAction` union, and internal `Raw*Output` schemas | < 300 lines |
| **Backend** | Configuration | `backend/app/utils/config.py` | `python-dotenv` loading of `backend/.env` (`override=False`), `GEMINI_API_KEY`, primary model, and fallback chain resolution | < 300 lines |
| **Backend** | External Client | `backend/app/utils/gemini_client.py` | `GeminiClient` implementing `AiClientProtocol` over `google-genai` `client.interactions.create` with thinking summaries, timeouts, and fallback | < 300 lines |
| **Backend** | Catalog Matcher | `backend/app/services/ai_catalog_matcher.py` | Deterministic candidate scoring and compact prompt serialization over `GameRepository` | < 300 lines |
| **Backend** | Domain Service | `backend/app/services/ai_service.py` | Prompt assembly, language rules, structured output validation, `game_id` hydration, reasoning resolution, action sanitization | < 300 lines |
| **Backend** | Benchmarks | `backend/benchmarks/golden_dataset.json`, `backend/scripts/benchmark_ai.py` | 18-case Golden Dataset and offline/live benchmark runner with post-evaluation reasoning | Scripts < 300 lines |
| **Backend** | API Router | `backend/app/routers/ai.py` | FastAPI `APIRouter` under `/ai` mounted at `/api` in `backend/app/main.py` | < 300 lines |
| **Backend** | DI Container | `backend/app/dependencies.py` | Registers `get_optional_current_user`, `get_ai_client`, and `get_ai_service` | < 300 lines |
| **Backend** | Config Template | `backend/config.example.env` | Safe committed template documenting `GEMINI_API_KEY`, `GEMINI_MODEL`, and `GEMINI_FALLBACK_MODELS` | Config |
| **Frontend** | Type Contracts | `frontend/src/types/ai.ts`, `frontend/src/types/index.ts` | Strict TypeScript interfaces matching `backend/app/models/ai.py` 1:1 | Strict TS |
| **Frontend** | Server State API | `frontend/src/store/api/aiApi.ts`, `frontend/src/store/store.ts` | RTK Query slice with Bearer token header injection (`getAiStatus`, `vibeMatch`, `analyzeGamerDna`, `getGameVerdict`, `runAiCommand`) | Store |
| **Frontend** | Client UI State | `frontend/src/store/slices/appSlice.ts`, `frontend/src/hooks/useCatalogFilters.ts` | Adds `"ai_lab"` to `AppView`, lifts `catalogFilters` into Redux, tracks `aiLabPrefillPrompt` | Store / Hook |
| **Frontend** | AI Surfaces | `frontend/src/features/ai/AiLabPage.tsx`, `VibePickCard.tsx`, `GamerDnaSection.tsx`, `GameVerdictCard.tsx`, `CommandCopilotPanel.tsx`, `AiSetupNotice.tsx` | Editorial AI views and embedded panels covering idle/empty, loading, error, and success states | < 250 lines each |
| **Frontend** | App Integration | `frontend/src/components/Navbar.tsx`, `CommandSearchDialog.tsx`, `frontend/src/App.tsx`, `features/games/ProfilePage.tsx`, `GameDetailsPage.tsx` | Navigation entry points, `Ctrl+K` Copilot integration, and page-level embedding | < 250 lines each |

---

## 3. Catalog Shortlisting & Grounding Pipeline

`backend/data/games.json` holds 2,279 verified games cached in memory via `mtime_ns` inside `GameRepository`. Sending full descriptions for all 2,279 records on every AI call would bloat token count and latency. Instead, `AiCatalogMatcher` and `AiService` execute a deterministic two-stage grounding pipeline:

```mermaid
flowchart LR
  Catalog["GameRepository (2,279 games, mtime_ns cache)"] --> Filter["AiCatalogMatcher (< 15 ms)"]
  Filter --> Pool["~90-Game Compact Pool (id | title | genres | platforms | dev | brief)"]
  Pool --> Gemini["Gemini Interactions API (Raw*Output JSON Schema)"]
  Gemini --> RawIds["Candidate game_ids + Typed Raw Actions"]
  RawIds --> Hydrate["AiService Hydration & Sanitization"]
  Hydrate --> Verify{"Exists in GameRepository?"}
  Verify -->|"Yes"| FullDto["Full GameResponse DTO"]
  Verify -->|"No (Hallucinated)"| Drop["Silently Dropped Server-Side"]
```

### 3.1 Pre-Filter Scoring (`AiCatalogMatcher`)
1. **Optional Scope Filters**: Applies requested `platform` filter and omits the user's owned `game_id`s when `exclude_library=True` (or when selecting a `wildcard_pick` for Gamer DNA).
2. **Deterministic Scoring**: Tokenizes the user prompt (or target game metadata) and scores candidates across `title`, `developer`, `genres`, `platforms`, and `description`. Mood and theme cues expand into genre weights.
3. **Diverse Staple Injection**: Combines top keyword/mood matches with balanced cross-genre staples so abstract prompts (such as books, movies, or life contexts) still have strong candidates across ~90 games.
4. **Compact Serialization**: Formats each candidate into a single line:
   `id | title (year) | genres | platforms | dev | brief_desc`

### 3.2 Post-Generation Grounding & Sanitization (`AiService`)
- **ID Hydration**: Every `game_id` returned inside `RawVibeMatchOutput`, `RawGamerDnaOutput`, `RawGameVerdictOutput`, and `RawAiCommandOutput` is looked up in `GameRepository`. Unrecognized IDs are silently dropped rather than returning broken cards.
- **Filter Validation**: On `FilterCatalogAction`, `genre` and `platform` values are validated against real catalog values (`AVAILABLE_GENRES` / `AVAILABLE_PLATFORMS` or indexed catalog sets); invalid filter strings are cleared to `None`.
- **Mutation Guard**: On `AddToLibraryAction`, `AiService` verifies `game_id` exists in `GameRepository` and always constructs `AddToLibraryAction` with `auto_execute=False` (enforced both at runtime and via Pydantic `Literal[False]`).
- **Read-Only Guarantee**: Neither `AiCatalogMatcher` nor `AiService` writes to `backend/data/games.json` or `backend/data/libraries.json`.

---

## 4. Gemini Interactions API Client & Fallback Strategy

`GeminiClient` (`backend/app/utils/gemini_client.py`) implements `AiClientProtocol` (`backend/app/types/ai.py`) using the official `google-genai>=3.5.0` Python SDK:

- **API Endpoint**: Google AI Studio GA Interactions API (`POST /v1/interactions`) via `client.interactions.create(...)`.
- **Privacy, Thinking & Structured Output**: Passes `store=False` (disabling provider-side interaction storage), `generation_config={"temperature": ..., "thinking_level": "medium" | "low", "thinking_summaries": "auto"}`, and `response_format={"type": "text", "mime_type": "application/json", "schema": model_cls.model_json_schema()}` derived from the internal `Raw*Output` Pydantic v2 schema. Extracts `step.type == "thought"` summaries into `thought_summary` and combines them with structured post-generation `reasoning`.
- **Model Fallback Chain**:
  1. Primary model from `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`).
  2. When the Interactions endpoint stalls or returns transient `503`/`429` errors, `GeminiClient` immediately falls back to `models.generate_content` (`gemini-3.1-flash-lite`, then `gemini-3.5-flash-lite`) via `gemini_generate_fallback.py`, then to `GEMINI_FALLBACK_MODELS` (`gemini-3.1-flash-lite`, `gemini-3.8-flash`, `gemini-4-hydrogen`).
- **Timeouts**: Disables hidden SDK retry loops (`attempts=1`) and enforces a 14-second timeout per model attempt within a 42-second total request budget.
- **Dependency-Injected Testing & Benchmarks**: Automated smoke tests (`backend/scripts/test_api.py` + `ai_test_helpers.py`) override `get_ai_client` via `app.dependency_overrides` with `FakeAiClient`. Golden Dataset benchmarks (`backend/scripts/benchmark_ai.py`) run in `--mode offline` (using `GoldenMockAiClient`) or `--mode live --judge` against real `games.json`.

### 4.1 Standardized Error Mapping

| Failure Condition | HTTP Status | Behavior |
|-------------------|-------------|----------|
| `GEMINI_API_KEY` missing / unconfigured | `503 Service Unavailable` | Clear setup error message; never crashes with `500` |
| `402` prepayment credits depleted / billing required | `503 Service Unavailable` | Clear billing setup error message; never retries uselessly |
| All fallback models return `503`/`429` or provider unreachable | `503 Service Unavailable` | Surfaces temporary availability notice with retry option |
| Provider returns malformed or schema-invalid JSON | `502 Bad Gateway` | Rejects corrupt payload cleanly before hydration |
| Per-attempt (14s) or total (42s) timeout exceeded | `504 Gateway Timeout` | Cancels wait and instructs user to retry |
| Pydantic request schema violation (e.g., prompt < 3 chars, > 3 history turns) | `422 Unprocessable Entity` | FastAPI validation error response |
| Missing/invalid token on `POST /api/ai/gamer-dna` | `401 Unauthorized` | Enforced by `Depends(get_current_user)` |
| Unknown `game_id` on `POST /api/ai/games/{game_id}/verdict` | `404 Not Found` | Verified against `GameRepository` prior to calling Gemini |

---

## 5. Authentication & Secret Management

### 5.1 Mixed vs Strict Auth Dependencies (`backend/app/dependencies.py`)
- **`get_current_user`**: Strict HMAC-SHA256 bearer token validation. Required on `POST /api/ai/gamer-dna` (guests receive `401 Unauthorized`).
- **`get_optional_current_user`**: Inspects the `Authorization: Bearer <token>` header when present and resolves `UserResponse`; returns `None` when the header is absent, malformed, or expired so public AI endpoints (`vibe-match`, `games/{game_id}/verdict`, `command`) degrade cleanly to guest mode instead of failing.
- **Tenant Isolation**: Whenever `current_user` is present, `AiService` queries `LibraryRepository` using `current_user.id` exclusively. Request DTOs never accept a client-supplied `user_id`.

### 5.2 Environment Configuration & Hook Guard Compliance
- `backend/app/utils/config.py` calls `load_backend_env()` (cached via `@lru_cache(maxsize=1)`), loading `backend/.env` with `python-dotenv` (`override=False`) so explicit OS environment variables always take precedence over `.env` values.
- **Configuration Variables**:
  - `GEMINI_API_KEY`: Google AI Studio key (required for live inference; never committed to git).
  - `GEMINI_MODEL`: Primary model identifier (optional, default `"gemini-3.5-flash-lite"`).
  - `GEMINI_FALLBACK_MODELS`: Optional comma-separated fallback model list (default `"gemini-3.1-flash-lite,gemini-3.8-flash,gemini-4-hydrogen"`).
- **Safe Template & Guardrails**: The repository ships `backend/config.example.env` with placeholder values. `.agents/scripts/hook_guards.py` intentionally blocks automated tool writes to paths containing `/.env` and shell commands deleting or overwriting `.env`. Developers copy `backend/config.example.env` to `backend/.env` manually on their local machine.
- **Safe Status Introspection**: `GET /api/ai/status` exposes only `{ configured: bool, model: str }` and never returns any portion of `GEMINI_API_KEY`.

---

## 6. API Surface & Contract Table

All routes are defined in `backend/app/routers/ai.py` (`prefix="/ai"`) and mounted under `/api` in `backend/app/main.py`.

| Endpoint | Method | Auth | Request Body | Status Codes | Response DTO |
|----------|--------|------|--------------|--------------|--------------|
| `/api/ai/status` | `GET` | None | None | `200 OK` | `AiStatusResponse` (`{ configured, model }`) |
| `/api/ai/vibe-match` | `POST` | Optional Bearer | `VibeMatchRequest` (`prompt`, `platform?`, `exclude_library?`, `tone?`) | `200 OK`<br>`422 Unprocessable`<br>`502` / `503` / `504` | `VibeMatchResponse` (`curator_note`, `evening_ritual`, `picks`, `model_used`) |
| `/api/ai/gamer-dna` | `POST` | Required Bearer | `GamerDnaRequest` (`tone?`, `language?`) | `200 OK`<br>`401 Unauthorized`<br>`422 Unprocessable`<br>`502` / `503` / `504` | `GamerDnaResponse` (`archetype_*`, `dna_summary`, `taste_traits`, `blind_spots`, `backlog_verdict`, `next_play_pick`, `wildcard_pick`, `model_used`) |
| `/api/ai/games/{game_id}/verdict` | `POST` | Optional Bearer | `GameVerdictRequest` (`language?`) | `200 OK`<br>`404 Not Found`<br>`422 Unprocessable`<br>`502` / `503` / `504` | `GameVerdictResponse` (`game_id`, `headline`, `match_score`, `match_label`, `best_for`, `skip_if`, `library_parallels`, `similar_alternatives`, `model_used`) |
| `/api/ai/command` | `POST` | Optional Bearer | `AiCommandRequest` (`query`, `current_view`, `selected_game_id?`, `current_theme`, `history?`) | `200 OK`<br>`422 Unprocessable`<br>`502` / `503` / `504` | `AiCommandResponse` (`reply`, `mode`, `actions`, `referenced_games`, `model_used`) |

---

## 7. Data Model & DTO Schemas

Backend Pydantic v2 models (`backend/app/models/ai.py`) define the single source of truth; TypeScript interfaces (`frontend/src/types/ai.ts`) mirror every field name, optionality, and nullability 1:1.

### 7.1 Shared Literal Types
- `AppView`: `"catalog" | "details" | "library" | "profile" | "ai_lab"`
- `VibeTone` / `AiTone` (vibe-match): `"editorial" | "playful"`
- `GamerDnaTone`: `"editorial" | "roast"`
- `AiLanguage`: `"auto" | "uk" | "en"`
- `AiCommandMode`: `"action" | "discovery" | "general"`
- `UiTheme` / `AiTheme`: `"light" | "dark"`

### 7.2 Endpoint DTO Definitions

| Schema | Fields & Constraints |
|--------|----------------------|
| **AiStatusResponse** | `configured: bool`, `model: str` |
| **VibeMatchRequest** | `prompt: str` (`min_length=3`, `max_length=500`), `platform: str \| None` (`max_length=60`), `exclude_library: bool = True`, `tone: "editorial" \| "playful" = "editorial"` |
| **VibeMatchPick** | `game: GameResponse`, `vibe_tag: str`, `why_it_fits: str`, `ideal_session: str` |
| **VibeMatchResponse** | `curator_note: str`, `evening_ritual: str`, `picks: list[VibeMatchPick]`, `reasoning: str`, `thought_summary: str \| None`, `model_used: str` |
| **GamerDnaRequest** | `tone: "editorial" \| "roast" = "editorial"`, `language: "auto" \| "uk" \| "en" = "auto"` |
| **TasteTrait** | `label: str`, `evidence: str` |
| **GameSuggestion** | `game: GameResponse`, `reason: str` |
| **GamerDnaResponse** | `archetype_title: str`, `archetype_tagline: str`, `dna_summary: str`, `taste_traits: list[TasteTrait]`, `blind_spots: list[str]`, `backlog_verdict: str`, `next_play_pick: GameSuggestion \| None`, `wildcard_pick: GameSuggestion \| None`, `reasoning: str`, `thought_summary: str \| None`, `model_used: str` |
| **GameVerdictRequest** | `language: "auto" \| "uk" \| "en" = "auto"` |
| **AlternativeGamePick** | `game: GameResponse`, `angle: str` |
| **GameVerdictResponse** | `game_id: str`, `headline: str`, `match_score: int \| None` (`0 <= score <= 100`), `match_label: str`, `best_for: list[str]`, `skip_if: list[str]`, `library_parallels: list[str]`, `similar_alternatives: list[AlternativeGamePick]`, `reasoning: str`, `thought_summary: str \| None`, `model_used: str` |
| **CommandTurn** | `query: str` (`min_length=1`, `max_length=500`), `reply: str` (`min_length=1`, `max_length=2000`) |
| **AiCommandRequest** | `query: str` (`min_length=1`, `max_length=500`), `current_view: AppView = "catalog"`, `selected_game_id: str \| None = None`, `current_theme: "light" \| "dark" = "light"`, `history: list[CommandTurn]` (`max_length=3`) |
| **AiCommandResponse** | `reply: str`, `mode: "action" \| "discovery" \| "general"`, `actions: list[AiAction]`, `referenced_games: list[GameResponse]`, `reasoning: str`, `thought_summary: str \| None`, `model_used: str` |

### 7.3 Discriminated `AiAction` Union (`discriminator="type"`)

| Variant | `type` | Payload Fields | `auto_execute` Policy |
|---------|--------|----------------|-----------------------|
| **NavigateAction** | `"navigate"` | `view: AppView`, `label: str` | `bool` (safe auto-execute) |
| **FilterCatalogAction** | `"filter_catalog"` | `search: str \| None`, `genre: str \| None`, `platform: str \| None`, `sort_by: CatalogSortBy \| None`, `label: str` | `bool` (safe auto-execute) |
| **OpenGameAction** | `"open_game"` | `game_id: str`, `game: GameResponse`, `label: str` | `bool` (safe auto-execute) |
| **SetThemeAction** | `"set_theme"` | `theme: "light" \| "dark"`, `label: str` | `bool` (safe auto-execute) |
| **AddToLibraryAction** | `"add_to_library"` | `game_id: str`, `status: PlayStatus`, `game: GameResponse`, `label: str` | Always `Literal[False]` (manual click required) |
| **OpenAiLabAction** | `"open_ai_lab"` | `prefill_prompt: str`, `label: str` | `bool` (navigates to `ai_lab` and prefills prompt) |

---

## 8. Frontend State Management, RTK Query & Action Dispatch

### 8.1 RTK Query Slice (`frontend/src/store/api/aiApi.ts`)
Registered in `frontend/src/store/store.ts` alongside `authApi`, `gamesApi`, and `libraryApi`:
- **Auth Header Injection**: `prepareHeaders` reads `localStorage.getItem("gamelibrary_token")` and attaches `Authorization: Bearer <token>` when signed in; omitted cleanly for guests.
- **Tag Types**: `["AiStatus"]` caches `GET /api/ai/status` so all AI views share configuration state without redundant polling.
- **Exported Hooks**:
  - `useGetAiStatusQuery`
  - `useVibeMatchMutation`
  - `useAnalyzeGamerDnaMutation`
  - `useGetGameVerdictMutation` (`{ gameId: string; body?: GameVerdictRequest }`)
  - `useRunAiCommandMutation`

### 8.2 Redux UI State & Catalog Filter Lifting (`appSlice.ts` + `useCatalogFilters.ts`)
- `AppView` adds `"ai_lab"` so `Navbar`, `App.tsx`, and `CommandCopilotPanel` can navigate directly to `AiLabPage`.
- `catalogFilters` (`{ search, genre, platform, sortBy, page }`) moves from local `useState` into `appSlice` with field setters (`setCatalogSearch`, `setCatalogGenre`, `setCatalogPlatform`, `setCatalogSortBy`, `setCatalogPage`), batch updates via `applyCatalogFilters` (auto-resetting `page` to `1` when filter criteria change), and `resetCatalogFilters`.
- `useCatalogFilters` reads and dispatches against `appSlice.catalogFilters` while keeping its exact return signature for `CatalogPage`, allowing `Ctrl+K` `filter_catalog` actions to filter the catalog from any active view.
- `aiLabPrefillPrompt` (updated via `openAiLabWithPrompt`, `setAiLabPrefillPrompt`, and cleared via `clearAiLabPrefillPrompt`) passes a prompt from `open_ai_lab` actions into `AiLabPage`, which consumes and clears the prefill on mount.

### 8.3 Copilot Execution & Component State Rules
- **Safe Auto-Execution**: Non-destructive actions (`set_theme`, `navigate`, `filter_catalog`, `open_game`, `open_ai_lab`) returned with `auto_execute: true` execute immediately and display a concise `sonner` toast confirmation.
- **Explicit Mutation Confirmation**: `add_to_library` actions render as confirmation buttons inside `CommandCopilotPanel`. Clicking as a guest opens `AuthModal`; clicking as an authenticated user invokes `useLibrary`, which invalidates `Library` and `Stats` RTK Query tags.
- **Transient Local State**: `CommandCopilotPanel` keeps at most 3 recent `{ query, reply }` pairs in component state with a `Clear` button (never written to `localStorage`). `GameVerdictCard` resets its displayed verdict whenever `game.id` changes.

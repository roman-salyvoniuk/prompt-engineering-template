import re
from collections import Counter
from collections.abc import Sequence

from app.models.ai import AiCommandRequest, GamerDnaRequest, VibeMatchRequest
from app.models.game import GameInDb
from app.models.library import LibraryEntryInDb
from app.models.user import UserResponse
from app.repositories.game_repository import GameRepository
from app.types.ai import AiLanguage
from app.types.library import PlayStatus

CYRILLIC_RE = re.compile(r"[\u0400-\u04FF]")


def resolve_target_language(
    requested: AiLanguage,
    *,
    user: UserResponse | None,
    entries: Sequence[LibraryEntryInDb],
) -> str:
    if requested in ("uk", "en"):
        return requested
    sample_parts: list[str] = []
    if user is not None:
        sample_parts.append(user.username)
    for entry in entries:
        if entry.notes:
            sample_parts.append(entry.notes)
    if CYRILLIC_RE.search(" ".join(sample_parts)):
        return "uk"
    return "en"


def language_directive(lang_code: str) -> str:
    if lang_code == "uk":
        return "Write ALL natural-language text fields in natural, idiomatic Ukrainian."
    return "Write ALL natural-language text fields in crisp, editorial English."


def summarize_user_library(
    entries: Sequence[LibraryEntryInDb],
    game_repo: GameRepository,
    *,
    max_items: int = 25,
) -> tuple[str, list[str], list[GameInDb]]:
    """Returns (formatted_summary, top_genres, want_to_play_games)."""
    if not entries:
        return "User has an empty collection.", [], []

    total = len(entries)
    completed = sum(1 for e in entries if e.status == PlayStatus.COMPLETED)
    playing = sum(1 for e in entries if e.status == PlayStatus.PLAYING)
    want_to_play = sum(1 for e in entries if e.status == PlayStatus.WANT_TO_PLAY)
    ratings = [e.rating for e in entries if e.rating is not None]
    avg_rating = f"{sum(ratings) / len(ratings):.1f}/10" if ratings else "unrated"
    completion_pct = round((completed / total) * 100, 1)

    genre_counts: Counter[str] = Counter()
    backlog_games: list[GameInDb] = []
    entry_lines: list[str] = []

    prioritized = sorted(
        entries,
        key=lambda e: (
            not e.is_favorite,
            -(e.rating or 0),
            e.status != PlayStatus.PLAYING,
        ),
    )

    for entry in prioritized:
        game = game_repo.get_by_id(entry.game_id)
        if not game:
            continue
        for genre in game.genres:
            genre_counts[genre] += 1
        if entry.status == PlayStatus.WANT_TO_PLAY:
            backlog_games.append(game)
        if len(entry_lines) < max_items:
            fav = " [FAV]" if entry.is_favorite else ""
            rate = f" rating={entry.rating}/10" if entry.rating is not None else ""
            note = f" note={entry.notes[:80]!r}" if entry.notes else ""
            entry_lines.append(
                f"- {game.id} | {game.title} ({game.release_year}) | "
                f"{', '.join(game.genres)} | status={entry.status.value}{rate}{fav}{note}"
            )

    top_genres = [
        genre
        for genre, _ in sorted(genre_counts.items(), key=lambda kv: (-kv[1], kv[0].lower()))[:5]
    ]
    header = (
        f"Stats: total={total}, completed={completed} ({completion_pct}%), "
        f"playing={playing}, want_to_play={want_to_play}, avg_rating={avg_rating}, "
        f"top_genres={', '.join(top_genres) or 'none'}."
    )
    return f"{header}\nEntries:\n" + "\n".join(entry_lines), top_genres, backlog_games


def build_vibe_match_prompts(
    req: VibeMatchRequest,
    *,
    candidates_text: str,
    library_context: str | None,
) -> tuple[str, str]:
    tone_guide = (
        "Tone: sharp, evocative editorial magazine curator (zero hype cliches)."
        if req.tone == "editorial"
        else "Tone: witty, playful, vivid game-night companion."
    )
    system_instruction = (
        "You are Antigravity, GameLibrary's editorial game curator. "
        "Mirror the exact language of the user's prompt (e.g., Ukrainian if prompt is Ukrainian, "
        "English if English). "
        f"{tone_guide} "
        "Select 3 to 4 games EXCLUSIVELY by exact game_id from CANDIDATES. "
        "Never invent or alter any game_id. Make every why_it_fits concrete and tied to the prompt. "
        "After selecting the picks, populate `reasoning` (2-4 concise sentences in the same language) "
        "explaining how you filtered candidates, weighed platform/library constraints, and rejected "
        "less fitting alternatives."
    )
    parts = [f"USER VIBE / REFERENCE PROMPT:\n{req.prompt}"]
    if req.platform and req.platform.lower() != "all":
        parts.append(f"REQUESTED PLATFORM: {req.platform}")
    if library_context:
        parts.append(f"USER COLLECTION CONTEXT:\n{library_context}")
    parts.append(f"CANDIDATES (use ONLY these exact game_id values):\n{candidates_text}")
    return system_instruction, "\n\n".join(parts)


def build_gamer_dna_prompts(
    req: GamerDnaRequest,
    *,
    lang_code: str,
    library_summary: str,
    backlog_text: str,
    wildcard_text: str,
) -> tuple[str, str]:
    tone_guide = (
        "Tone: affectionate, witty roast of gaming habits and backlog procrastination — funny, never mean."
        if req.tone == "roast"
        else "Tone: insightful editorial taste analyst — grounded, specific, sharp."
    )
    system_instruction = (
        "You are Antigravity, analyzing a player's GameLibrary collection to craft a Gamer DNA dossier. "
        f"{language_directive(lang_code)} {tone_guide} "
        "Provide 3-4 taste_traits citing real titles from the user's library and 1-2 blind_spots. "
        "For next_play_pick, choose a game_id strictly from BACKLOG_CANDIDATES if non-empty (else null). "
        "For wildcard_pick, choose a game_id strictly from WILDCARD_CANDIDATES (games outside the library). "
        "Never invent game_id values. "
        "After evaluating the collection, populate `reasoning` (2-4 sentences in the target language) "
        "explaining how ratings, completion rate, notes, and genre balance led to this verdict and picks."
    )
    prompt = (
        f"USER LIBRARY:\n{library_summary}\n\n"
        f"BACKLOG_CANDIDATES (want_to_play):\n{backlog_text or 'None'}\n\n"
        f"WILDCARD_CANDIDATES (outside user library):\n{wildcard_text}"
    )
    return system_instruction, prompt


def build_game_verdict_prompts(
    *,
    game: GameInDb,
    lang_code: str,
    has_personalization: bool,
    library_summary: str | None,
    alternatives_text: str,
) -> tuple[str, str]:
    personal_rule = (
        "User has a collection: compute a calibrated match_score (0-100), concise match_label, "
        "and 1-3 concrete library_parallels referencing games they rated or favorited."
        if has_personalization
        else "User is a guest or has an empty library: set match_score to null, "
        "library_parallels to [], and match_label to an editorial brief label."
    )
    system_instruction = (
        "You are Antigravity, writing concise editorial Field Notes for a game on GameLibrary. "
        f"{language_directive(lang_code)} {personal_rule} "
        "Provide 2-3 crisp best_for bullets, 2-3 honest skip_if bullets, and 2-3 distinct "
        "similar_alternatives (at least 2) using ONLY exact game_id values from ALTERNATIVE_CANDIDATES. "
        "After evaluating the game, populate `reasoning` (2-4 sentences in the target language) "
        "justifying the score/fit judgment, key trade-offs, and choice of alternatives."
    )
    game_block = (
        f"TARGET GAME:\n"
        f"id: {game.id}\ntitle: {game.title} ({game.release_year})\n"
        f"developer: {game.developer}\ngenres: {', '.join(game.genres)}\n"
        f"platforms: {', '.join(game.platforms)}\ndescription: {game.description}"
    )
    parts = [game_block]
    if has_personalization and library_summary:
        parts.append(f"USER COLLECTION:\n{library_summary}")
    parts.append(f"ALTERNATIVE_CANDIDATES (exact game_id only):\n{alternatives_text}")
    return system_instruction, "\n\n".join(parts)


def build_command_prompts(
    req: AiCommandRequest,
    *,
    allowed_genres: Sequence[str],
    allowed_platforms: Sequence[str],
    selected_game: GameInDb | None,
    library_summary: str | None,
    candidates_text: str,
) -> tuple[str, str]:
    query_lang_rule = (
        language_directive("uk")
        if CYRILLIC_RE.search(req.query)
        else (
            "Respond strictly in the exact language of USER_QUERY "
            "(e.g., English when written in English). Never switch to Ukrainian "
            "unless USER_QUERY itself is written in Ukrainian."
        )
    )
    system_instruction = (
        "You are Antigravity Command Copilot embedded in GameLibrary's Ctrl+K palette. "
        f"{query_lang_rule} "
        "You handle three modes: "
        "'action' (site navigation, theme switching, catalog filtering, opening a title, adding to library), "
        "'discovery' (game recommendations, comparisons, taste advice grounded in CANDIDATES), and "
        "'general' (helpful open-ended non-gaming requests like routines, movies, writing, schedules). "
        "Action rules: "
        "- Use ONLY exact game_id from CANDIDATES for open_game, add_to_library, and referenced_game_ids. "
        "- For filter_catalog, use ONLY values from ALLOWED_GENRES and ALLOWED_PLATFORMS (or null). "
        "- Pure UI actions (set_theme, navigate, filter_catalog, open_game) may set auto_execute=true "
        "when the user directly asks to perform them; add_to_library MUST ALWAYS set auto_execute=false. "
        "- Keep reply concise (1-4 sentences) and actionable. "
        "- After deciding the mode and actions, populate `reasoning` (1-3 concise sentences in the "
        "query language) explaining how you classified intent, resolved entities/filters, and applied safety rules."
    )
    context_lines = [
        f"UI_STATE: view={req.current_view}, theme={req.current_theme}",
        f"ALLOWED_GENRES: {', '.join(allowed_genres)}",
        f"ALLOWED_PLATFORMS: {', '.join(allowed_platforms)}",
    ]
    if selected_game:
        context_lines.append(
            f"CURRENTLY_OPEN_GAME: {selected_game.id} | {selected_game.title} ({selected_game.release_year})"
        )
    if library_summary:
        context_lines.append(f"USER_COLLECTION:\n{library_summary}")
    if req.history:
        history_block = "\n".join(f"Q: {t.query}\nA: {t.reply}" for t in req.history[-3:])
        context_lines.append(f"RECENT_TURNS:\n{history_block}")
    context_lines.append(f"CANDIDATES:\n{candidates_text}")
    context_lines.append(f"USER_QUERY:\n{req.query}")
    return system_instruction, "\n\n".join(context_lines)

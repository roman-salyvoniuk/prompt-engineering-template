import re

from app.models.game import GameInDb
from app.repositories.game_repository import GameRepository

TOKEN_RE = re.compile(r"[^\W_]+", re.UNICODE)

STOP_WORDS = frozenset(
    (
        "the and for with that this from into like want game games play something about after "
        "show find give some very more most best good для про або але хочу гру ігри ігор мені "
        "щось після покажи знайди на вечір"
    ).split()
)

MOOD_GENRE_HINTS: tuple[tuple[tuple[str, ...], tuple[str, ...], tuple[str, ...]], ...] = (
    (
        ("noir", "rain", "neon", "cyber", "detective", "нуар", "дощ", "неон", "кібер", "детектив"),
        ("RPG", "Adventure", "Indie", "Action"),
        ("noir", "neon", "cyber", "detective", "mystery", "city", "dark", "dystopian", "skill"),
    ),
    (
        (
            "cozy",
            "chill",
            "relax",
            "unwind",
            "calm",
            "peaceful",
            "farm",
            "затиш",
            "спокійн",
            "розслаб",
            "ферм",
        ),
        ("Simulation", "Indie", "Adventure", "Card Game", "Strategy"),
        ("cozy", "relax", "farm", "craft", "build", "peaceful", "valley", "town", "story"),
    ),
    (
        (
            "dune",
            "sci-fi",
            "scifi",
            "space",
            "galaxy",
            "alien",
            "future",
            "космос",
            "фантаст",
            "науков",
        ),
        ("RPG", "Strategy", "Action", "Shooter", "Adventure"),
        ("space", "sci-fi", "galaxy", "planet", "future", "alien", "solar", "dune", "mass"),
    ),
    (
        ("tactical", "strategy", "turn", "chess", "deck", "тактик", "стратег", "карт"),
        ("Strategy", "Card Game", "RPG", "Roguelike"),
        ("tactical", "strategy", "turn-based", "command", "deck", "squad", "empire"),
    ),
    (
        ("fast", "chaotic", "arcade", "adrenaline", "intense", "швидк", "аркад", "адреналін"),
        ("Action", "Shooter", "Roguelike", "Fighting", "Racing"),
        ("fast", "arcade", "combat", "action", "speed", "intense", "shoot", "slash"),
    ),
    (
        ("horror", "dark", "gothic", "creepy", "survival", "жах", "темн", "похмур", "готик"),
        ("RPG", "Action", "Adventure", "Indie", "Metroidvania"),
        ("horror", "dark", "survival", "monster", "gothic", "nightmare", "war-torn", "ruined"),
    ),
    (
        ("rpg", "role", "fantasy", "magic", "witcher", "dragon", "рольов", "рпг", "фентез"),
        ("RPG", "Adventure", "Action", "Strategy"),
        ("fantasy", "magic", "kingdom", "dragon", "sword", "quest", "role", "party"),
    ),
    (
        ("story", "narrative", "emotional", "book", "movie", "атмосфер", "сюжет", "глибок", "книг"),
        ("RPG", "Adventure", "Indie"),
        ("story", "narrative", "character", "journey", "choice", "world", "explore"),
    ),
    (
        ("indie", "short", "інді", "коротк", "платформ"),
        ("Indie", "Adventure", "Action", "Metroidvania", "Roguelike"),
        ("indie", "hand-crafted", "platformer", "journey", "dungeon", "explore"),
    ),
    (
        ("multiplayer", "coop", "friends", "online", "competitive", "друз", "кооп", "онлайн"),
        ("MMORPG", "MOBA", "Battle Royale", "Shooter", "Sports", "Fighting"),
        ("multiplayer", "online", "team", "co-op", "competitive", "arena"),
    ),
    (
        ("roguelike", "roguelite", "metroidvania", "souls", "challenge", "складн", "рогалик"),
        ("Roguelike", "Metroidvania", "Action", "Indie"),
        ("roguelike", "rogue-like", "dungeon", "boss", "run", "labyrinth", "challenge"),
    ),
)

PLATFORM_ALIASES: dict[str, str] = {
    "pc": "PC",
    "windows": "PC",
    "steam": "PC",
    "mac": "PC",
    "ps": "PlayStation",
    "ps4": "PlayStation",
    "ps5": "PlayStation",
    "playstation": "PlayStation",
    "sony": "PlayStation",
    "xbox": "Xbox",
    "switch": "Nintendo Switch",
    "nintendo": "Nintendo Switch",
    "nintendo switch": "Nintendo Switch",
    "web": "Web Browser",
    "browser": "Web Browser",
    "web browser": "Web Browser",
}


def _tokenize(text: str) -> list[str]:
    tokens: list[str] = []
    seen: set[str] = set()
    for match in TOKEN_RE.findall(text.lower()):
        if len(match) < 2 or match in STOP_WORDS or match in seen:
            continue
        seen.add(match)
        tokens.append(match)
    return tokens


def _expand_mood_hints(query_lower: str, tokens: list[str]) -> tuple[dict[str, float], set[str]]:
    genre_weights: dict[str, float] = {}
    desc_terms: set[str] = set()
    for triggers, genres, terms in MOOD_GENRE_HINTS:
        if any(trig in query_lower or any(t.startswith(trig) for t in tokens) for trig in triggers):
            for genre in genres:
                genre_weights[genre.lower()] = genre_weights.get(genre.lower(), 0.0) + 4.5
            desc_terms.update(terms)
    return genre_weights, desc_terms


class AiCatalogMatcher:
    """Fast deterministic pre-filter over GameRepository for grounded Gemini prompts."""

    def __init__(self, game_repo: GameRepository) -> None:
        self._game_repo = game_repo

    def get_allowed_genres(self) -> dict[str, str]:
        genres: dict[str, str] = {}
        for game in self._game_repo.list_all():
            for genre in game.genres:
                genres.setdefault(genre.lower(), genre)
        return genres

    def get_allowed_platforms(self) -> dict[str, str]:
        platforms: dict[str, str] = {}
        for game in self._game_repo.list_all():
            for platform in game.platforms:
                platforms.setdefault(platform.lower(), platform)
        return platforms

    def canonicalize_genre(self, value: str | None) -> str | None:
        if not value or not value.strip():
            return None
        cleaned = value.strip().lower()
        return None if cleaned == "all" else self.get_allowed_genres().get(cleaned)

    def canonicalize_platform(self, value: str | None) -> str | None:
        if not value or not value.strip():
            return None
        cleaned = value.strip().lower()
        if cleaned == "all":
            return None
        allowed = self.get_allowed_platforms()
        if cleaned in allowed:
            return allowed[cleaned]
        aliased = PLATFORM_ALIASES.get(cleaned)
        return allowed.get(aliased.lower()) if aliased else None

    def shortlist_for_prompt(
        self,
        query: str,
        *,
        platform: str | None = None,
        exclude_ids: set[str] | None = None,
        always_include_ids: set[str] | None = None,
        limit: int = 90,
    ) -> list[GameInDb]:
        canonical_platform = self.canonicalize_platform(platform)
        all_games = self._game_repo.list_all(platform=canonical_platform)
        if not all_games and canonical_platform is not None:
            all_games = self._game_repo.list_all()

        excluded = exclude_ids or set()
        candidates = [g for g in all_games if g.id not in excluded] or list(all_games)
        query_lower = query.strip().lower()
        tokens = _tokenize(query_lower)
        genre_weights, mood_terms = _expand_mood_hints(query_lower, tokens)

        scored = [
            (self._score_game(g, query_lower, tokens, genre_weights, mood_terms), g)
            for g in candidates
        ]
        scored.sort(key=lambda item: (-item[0], -item[1].release_year, item[1].title.lower()))

        selected: list[GameInDb] = []
        selected_ids: set[str] = set()
        for forced_id in always_include_ids or set():
            forced = self._game_repo.get_by_id(forced_id)
            if forced and forced.id not in selected_ids:
                selected.append(forced)
                selected_ids.add(forced.id)

        primary_quota = max(limit - 20, int(limit * 0.78))
        for _, game in scored:
            if len(selected) >= primary_quota:
                break
            if game.id not in selected_ids:
                selected.append(game)
                selected_ids.add(game.id)

        if len(selected) < limit:
            self._append_diverse_staples(candidates, selected, selected_ids, limit)
        return selected[:limit]

    def shortlist_similar_games(
        self, target: GameInDb, *, exclude_ids: set[str] | None = None, limit: int = 35
    ) -> list[GameInDb]:
        excluded = (exclude_ids or set()) | {target.id}
        target_genres = {g.lower() for g in target.genres}
        target_platforms = {p.lower() for p in target.platforms}
        target_dev = target.developer.strip().lower()
        target_tokens = set(_tokenize(f"{target.title} {target.description}"))

        scored: list[tuple[float, GameInDb]] = []
        for game in self._game_repo.list_all():
            if game.id in excluded:
                continue
            score = sum(7.0 for g in game.genres if g.lower() in target_genres)
            if target_dev and game.developer.strip().lower() == target_dev:
                score += 8.0
            score += min(sum(1 for p in game.platforms if p.lower() in target_platforms), 4) * 1.4
            score += max(0.0, 2.5 - abs(game.release_year - target.release_year) * 0.2)
            if target_tokens and game.description:
                desc_lower = game.description.lower()
                score += min(sum(1 for tok in target_tokens if tok in desc_lower), 6) * 1.2
            scored.append((score, game))

        scored.sort(key=lambda item: (-item[0], -item[1].release_year, item[1].title.lower()))
        return [game for _, game in scored[:limit]]

    def shortlist_wildcards(
        self, preferred_genres: list[str], *, exclude_ids: set[str], limit: int = 45
    ) -> list[GameInDb]:
        pref_set = {g.lower() for g in preferred_genres}
        candidates = [g for g in self._game_repo.list_all() if g.id not in exclude_ids]
        selected: list[GameInDb] = []
        selected_ids: set[str] = set()
        contrasting = [
            g for g in candidates if not any(gen.lower() in pref_set for gen in g.genres)
        ]
        self._append_diverse_staples(contrasting, selected, selected_ids, limit // 2)
        self._append_diverse_staples(candidates, selected, selected_ids, limit)
        return selected[:limit]

    @staticmethod
    def _score_game(
        game: GameInDb,
        query_lower: str,
        tokens: list[str],
        genre_weights: dict[str, float],
        mood_terms: set[str],
    ) -> float:
        title_l = game.title.lower()
        dev_l = game.developer.lower()
        desc_l = game.description.lower()
        genres_l = [g.lower() for g in game.genres]
        platforms_l = [p.lower() for p in game.platforms]

        score = 0.0
        if len(query_lower) >= 3 and query_lower in title_l:
            score += 28.0
        if len(query_lower) >= 3 and query_lower in dev_l:
            score += 14.0
        for tok in tokens:
            if tok in title_l:
                score += 9.0
            if tok in dev_l:
                score += 6.0
            if any(tok == gen or tok in gen for gen in genres_l):
                score += 5.5
            if any(tok in plat for plat in platforms_l):
                score += 3.0
            if tok in desc_l:
                score += 2.0
        score += sum(genre_weights.get(gen, 0.0) for gen in genres_l)
        if mood_terms and desc_l:
            score += min(sum(1 for term in mood_terms if term in desc_l), 4) * 2.5
        score += min(len(game.platforms), 3) * 1.4
        if desc_l and "is an acclaimed " not in desc_l:
            score += 2.2
        return score + max(0, game.release_year - 1990) * 0.02

    @staticmethod
    def _append_diverse_staples(
        candidates: list[GameInDb],
        selected: list[GameInDb],
        selected_ids: set[str],
        limit: int,
    ) -> None:
        by_genre: dict[str, list[GameInDb]] = {}
        for game in candidates:
            if game.id not in selected_ids:
                primary = game.genres[0] if game.genres else "Other"
                by_genre.setdefault(primary, []).append(game)
        genre_keys = sorted(by_genre.keys())
        cursor = 0
        while len(selected) < limit and genre_keys:
            added_any = False
            for genre in genre_keys:
                bucket = by_genre[genre]
                if cursor < len(bucket):
                    game = bucket[cursor]
                    if game.id not in selected_ids:
                        selected.append(game)
                        selected_ids.add(game.id)
                        added_any = True
                        if len(selected) >= limit:
                            break
            if not added_any:
                break
            cursor += 1

    @staticmethod
    def format_candidates(games: list[GameInDb], *, max_desc_chars: int = 75) -> str:
        lines: list[str] = []
        for game in games:
            brief = " ".join(game.description.replace("|", " ").split())
            if len(brief) > max_desc_chars:
                brief = f"{brief[: max_desc_chars - 1].rstrip()}..."
            genres = ", ".join(game.genres)
            platforms = ", ".join(game.platforms)
            lines.append(
                f"{game.id} | {game.title} ({game.release_year}) | {genres} | "
                f"{platforms} | {game.developer} | {brief}"
            )
        return "\n".join(lines)

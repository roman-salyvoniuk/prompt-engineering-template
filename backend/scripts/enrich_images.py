"""Enrich catalog cover_image and hero_image URLs using SteamGridDB, Steam CDN, and FreeToGame."""

from __future__ import annotations

import asyncio
import re
import shutil
import urllib.parse
from typing import Any

import httpx

from app.models.game import GameInDb
from app.utils.config import get_steamgriddb_api_key
from app.utils.json_store import read_list_file, write_list_file
from app.utils.paths import get_data_dir

SGDB_BASE = "https://www.steamgriddb.com/api/v2"
STEAM_CDN = "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps"
STEAM_APP_RE = re.compile(r"/apps/(\d+)/")
FTG_ID_RE = re.compile(r"freetogame\.com/g/(\d+)/")
NON_ALNUM_RE = re.compile(r"[^a-z0-9]")


def _norm_title(title: str) -> str:
    cleaned = title.lower().replace("tom clancy's ", "").replace("tom clancy’s ", "")
    return NON_ALNUM_RE.sub("", cleaned)


def _pick_best_grid(items: list[dict[str, Any]]) -> str | None:
    candidates = [
        x
        for x in items
        if x.get("url")
        and not x.get("nsfw")
        and not x.get("humor")
        and x.get("width", 0) > x.get("height", 0)
    ]
    if not candidates:
        return None
    candidates.sort(
        key=lambda x: (x.get("width", 0) >= 920, x.get("score", 0), x.get("width", 0)), reverse=True
    )
    return str(candidates[0]["url"])


def _pick_best_hero(items: list[dict[str, Any]]) -> str | None:
    candidates = [x for x in items if x.get("url") and not x.get("nsfw") and not x.get("humor")]
    if not candidates:
        return None
    candidates.sort(
        key=lambda x: (x.get("width", 0) >= 1920, x.get("score", 0), x.get("width", 0)),
        reverse=True,
    )
    return str(candidates[0]["url"])


async def _get_json(
    client: httpx.AsyncClient,
    url: str,
    params: dict[str, str] | None = None,
    headers: dict[str, str] | None = None,
) -> dict[str, Any] | None:
    for attempt in range(4):
        try:
            resp = await client.get(url, params=params, headers=headers)
            if resp.status_code == 429:
                await asyncio.sleep(1.5 * (attempt + 1))
                continue
            if resp.status_code == 200:
                data: dict[str, Any] = resp.json()
                return data
            return None
        except httpx.HTTPError:
            await asyncio.sleep(0.6 * (attempt + 1))
    return None


async def _head_ok(client: httpx.AsyncClient, url: str) -> bool:
    for attempt in range(2):
        try:
            resp = await client.head(url, follow_redirects=True)
            return resp.status_code == 200
        except httpx.HTTPError:
            await asyncio.sleep(0.4 * (attempt + 1))
    return False


async def _fetch_steam_batches(
    client: httpx.AsyncClient,
    appids: list[str],
    sgdb_headers: dict[str, str],
) -> tuple[dict[str, str], dict[str, str]]:
    grids_by_appid: dict[str, str] = {}
    heroes_by_appid: dict[str, str] = {}
    sem = asyncio.Semaphore(4)

    async def process_batch(batch: list[str]) -> None:
        ids_param = ",".join(batch)
        params_common = {"types": "static", "nsfw": "false", "humor": "false"}
        async with sem:
            grid_res, hero_res = await asyncio.gather(
                _get_json(
                    client,
                    f"{SGDB_BASE}/grids/steam/{ids_param}",
                    params={**params_common, "dimensions": "920x430"},
                    headers=sgdb_headers,
                ),
                _get_json(
                    client,
                    f"{SGDB_BASE}/heroes/steam/{ids_param}",
                    params=params_common,
                    headers=sgdb_headers,
                ),
            )

        if grid_res and isinstance(grid_res.get("data"), list):
            for aid, entry in zip(batch, grid_res["data"], strict=False):
                if isinstance(entry, dict) and entry.get("success"):
                    url = _pick_best_grid(entry.get("data") or [])
                    if url:
                        grids_by_appid[aid] = url

        if hero_res and isinstance(hero_res.get("data"), list):
            for aid, entry in zip(batch, hero_res["data"], strict=False):
                if isinstance(entry, dict) and entry.get("success"):
                    url = _pick_best_hero(entry.get("data") or [])
                    if url:
                        heroes_by_appid[aid] = url

    batches = [appids[i : i + 25] for i in range(0, len(appids), 25)]
    await asyncio.gather(*(process_batch(b) for b in batches))
    return grids_by_appid, heroes_by_appid


async def _enrich_non_steam_game(
    client: httpx.AsyncClient,
    game: GameInDb,
    sgdb_headers: dict[str, str] | None,
    sem: asyncio.Semaphore,
) -> tuple[str | None, str | None]:
    grid_url: str | None = None
    hero_url: str | None = None
    target_norm = _norm_title(game.title)

    async with sem:
        if sgdb_headers:
            encoded = urllib.parse.quote(game.title)
            search = await _get_json(
                client, f"{SGDB_BASE}/search/autocomplete/{encoded}", headers=sgdb_headers
            )
            matches = search.get("data") if search else None
            if isinstance(matches, list):
                matched = next(
                    (m for m in matches if _norm_title(str(m.get("name", ""))) == target_norm),
                    None,
                )
                if matched and matched.get("id"):
                    sgdb_id = matched["id"]
                    params_common = {"types": "static", "nsfw": "false", "humor": "false"}
                    g_res, h_res = await asyncio.gather(
                        _get_json(
                            client,
                            f"{SGDB_BASE}/grids/game/{sgdb_id}",
                            params={**params_common, "dimensions": "920x430"},
                            headers=sgdb_headers,
                        ),
                        _get_json(
                            client,
                            f"{SGDB_BASE}/heroes/game/{sgdb_id}",
                            params=params_common,
                            headers=sgdb_headers,
                        ),
                    )
                    if g_res and isinstance(g_res.get("data"), list):
                        grid_url = _pick_best_grid(g_res["data"])
                    if h_res and isinstance(h_res.get("data"), list):
                        hero_url = _pick_best_hero(h_res["data"])

        if not hero_url:
            store = await _get_json(
                client,
                "https://store.steampowered.com/api/storesearch/",
                params={"term": game.title, "l": "english", "cc": "US"},
            )
            items = store.get("items") if store else None
            if isinstance(items, list):
                steam_hit = next(
                    (it for it in items if _norm_title(str(it.get("name", ""))) == target_norm),
                    None,
                )
                if steam_hit and steam_hit.get("id"):
                    aid = str(steam_hit["id"])
                    if not grid_url:
                        c_url = f"{STEAM_CDN}/{aid}/capsule_616x353.jpg"
                        if await _head_ok(client, c_url):
                            grid_url = c_url
                    h_url = f"{STEAM_CDN}/{aid}/library_hero.jpg"
                    if await _head_ok(client, h_url):
                        hero_url = h_url

        ftg_match = FTG_ID_RE.search(game.cover_image)
        if ftg_match and (not hero_url or not grid_url):
            ftg_id = ftg_match.group(1)
            detail = await _get_json(client, f"https://www.freetogame.com/api/game?id={ftg_id}")
            screenshots = detail.get("screenshots") if detail else None
            if isinstance(screenshots, list) and screenshots:
                ss_url = str(screenshots[0].get("image", "")).strip()
                if ss_url:
                    hero_url = hero_url or ss_url

    return grid_url, hero_url


async def enrich_catalog() -> None:
    data_dir = get_data_dir()
    games_path = data_dir / "games.json"
    backup_path = data_dir / "games.backup.json"
    shutil.copy2(games_path, backup_path)
    print(f"Backup saved to {backup_path}")

    games = read_list_file(games_path, GameInDb)
    sgdb_key = get_steamgriddb_api_key()
    sgdb_headers = {"Authorization": f"Bearer {sgdb_key}"} if sgdb_key else None

    steam_indices: dict[str, list[int]] = {}
    non_steam_indices: list[int] = []
    for idx, game in enumerate(games):
        m = STEAM_APP_RE.search(game.cover_image)
        if m:
            steam_indices.setdefault(m.group(1), []).append(idx)
        else:
            non_steam_indices.append(idx)

    print(
        f"Catalog loaded: {len(games)} games ({len(steam_indices)} Steam, {len(non_steam_indices)} non-Steam)"
    )

    stats = {"sgdb_cover": 0, "capsule_616": 0, "hero_fallback_cover": 0, "hero_set": 0}

    async with httpx.AsyncClient(timeout=20.0) as client:
        grids_by_appid: dict[str, str] = {}
        heroes_by_appid: dict[str, str] = {}
        if sgdb_headers and steam_indices:
            print("Fetching SteamGridDB batches for Steam titles...")
            grids_by_appid, heroes_by_appid = await _fetch_steam_batches(
                client, list(steam_indices.keys()), sgdb_headers
            )
            print(
                f"  SteamGridDB matches: {len(grids_by_appid)} grids, {len(heroes_by_appid)} heroes"
            )

        cdn_sem = asyncio.Semaphore(24)

        async def resolve_steam_cdn(aid: str) -> None:
            need_cover = aid not in grids_by_appid
            need_hero = aid not in heroes_by_appid
            if not need_cover and not need_hero:
                return
            async with cdn_sem:
                if need_cover:
                    c_url = f"{STEAM_CDN}/{aid}/capsule_616x353.jpg"
                    if await _head_ok(client, c_url):
                        grids_by_appid[aid] = c_url
                        stats["capsule_616"] += 1
                if need_hero:
                    h_url = f"{STEAM_CDN}/{aid}/library_hero.jpg"
                    if await _head_ok(client, h_url):
                        heroes_by_appid[aid] = h_url

        print("Checking Steam CDN high-res fallbacks...")
        await asyncio.gather(*(resolve_steam_cdn(aid) for aid in steam_indices))

        for aid, idxs in steam_indices.items():
            for idx in idxs:
                g = games[idx]
                new_cover = grids_by_appid.get(aid)
                new_hero = heroes_by_appid.get(aid, "")
                if new_cover:
                    if new_cover.startswith("https://cdn2.steamgriddb.com"):
                        stats["sgdb_cover"] += 1
                    g = g.model_copy(update={"cover_image": new_cover})
                if new_hero:
                    stats["hero_set"] += 1
                    g = g.model_copy(update={"hero_image": new_hero})
                games[idx] = g

        print("Enriching non-Steam / FreeToGame titles...")
        non_steam_sem = asyncio.Semaphore(6)
        results = await asyncio.gather(
            *(
                _enrich_non_steam_game(client, games[idx], sgdb_headers, non_steam_sem)
                for idx in non_steam_indices
            )
        )
        for idx, (grid_url, hero_url) in zip(non_steam_indices, results, strict=True):
            g = games[idx]
            is_ftg = "freetogame.com" in g.cover_image
            if grid_url:
                stats["sgdb_cover"] += 1
                g = g.model_copy(update={"cover_image": grid_url})
            elif is_ftg and hero_url:
                # Replace blurry 365x206 FreeToGame thumbnail with crisp 1920px hero/screenshot
                stats["hero_fallback_cover"] += 1
                g = g.model_copy(update={"cover_image": hero_url})
            if hero_url:
                stats["hero_set"] += 1
                g = g.model_copy(update={"hero_image": hero_url})
            games[idx] = g

    write_list_file(games_path, games)
    print(f"Saved {len(games)} games to {games_path}")
    print("Enrichment summary:", stats)


def main() -> None:
    asyncio.run(enrich_catalog())


if __name__ == "__main__":
    main()

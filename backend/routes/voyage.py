"""Voyage tracker API, mounted at /api/voyage.

Who may do what:
- anyone: read the voyage (GET /voyage) and its photos
- crew key: write log entries, upload photos, send a position by hand
- tracker key: send positions only (the phone's tracking app)
- admin session (password): settings, keys, deleting, the freeze switch

Positions recorded before the departure time are kept but never published,
so the tracker can be tested at home. Positions are never thrown away for
looking wrong: the public track simply leaves out what the boat could not
have reached (see voyage_core.plausible_track), and the admin can delete them.
"""
import asyncio
import base64
import json
import logging
import math
import os
import re
import time
import uuid
from typing import Annotated, List, Literal, Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.routing import APIRoute
from pydantic import BaseModel, Field
from pymongo.errors import DuplicateKeyError

from services import voyage_translation
from services import voyage_core as core

logger = logging.getLogger(__name__)

# --------------------------------------------------------------------------- limits

ID_PATTERN = r"^[A-Za-z0-9_-]{8,64}$"
ID_RE = re.compile(r"[A-Za-z0-9_-]{8,64}")

JSON_BODY_LIMIT = 64 * 1024

MAX_SPEED_KN = 50  # faster than this between two fixes is not a sailing boat
MAX_FIX_ACCURACY_M = 1000
# A browser position coarser than this comes from Wi-Fi or the network, not GPS,
# and can be the router's remembered location rather than where the boat is.
MAX_DEVICE_ACCURACY_M = 50
# An entry's own GPS position further than this from the track is taken to be wrong.
ENTRY_TRACK_TOLERANCE_NM = 5
MAX_FIX_AGE_S = 90 * 86400
MAX_ENTRY_AGE_S = 60 * 86400
FUTURE_SLACK_S = 600

# A tracker catching up after days offline sends thousands of fixes at once, and it
# may not retry one that is refused, so this is only a guard against a runaway client.
FIXES_PER_HOUR = 30_000
MIN_TRACKER_SPACING_S = 120  # closer fixes from the tracking app add nothing at sailing speed
ENTRIES_PER_HOUR = 60
PHOTOS_PER_HOUR = 150
MAX_PHOTOS_TOTAL = 3000
# A video arrives in parts, so a dropped connection costs one part and not the film.
VIDEO_PART_BYTES = 2 * 1024 * 1024
MAX_VIDEO_BYTES = 200 * 1024 * 1024
MAX_VIDEO_PARTS = MAX_VIDEO_BYTES // VIDEO_PART_BYTES
MAX_VIDEOS_TOTAL = 300
MAX_VIDEO_STORE_BYTES = 20 * 1024**3
VIDEOS_PER_HOUR = 20
VIDEO_TYPES = {"mp4": "video/mp4", "mov": "video/quicktime", "webm": "video/webm"}
MY_ENTRIES_LIMIT = 200
MAX_ACTIVE_KEYS = 50
MAX_TRACK_POINTS = 2000

ADMIN_TRIES_PER_CLIENT = 5
ADMIN_LOCK_S = 15 * 60
ADMIN_QUEUE = 4  # sign-ins allowed to wait behind the one being checked
ADMIN_SLOW_AFTER = 20  # wrong passwords from anyone, after which every check is slowed
ADMIN_SLOW_S = 2.0
ADMIN_SESSION_S = 12 * 3600

PUBLIC_CACHE_S = 15
WEATHER_TTL_S = 30 * 60
WEATHER_RETRY_S = 5 * 60
# A forecast fetched longer ago than this is not shown: the page presents it as the
# weather now, and on a quiet day the last one fetched can be many hours old.
WEATHER_MAX_AGE_S = 2 * 3600
WEATHER_MAX_FIX_AGE_S = 48 * 3600
# The wave forecast for the ocean around the route. The models behind it are run
# every six to twelve hours, and every point of it counts against a daily allowance.
SEA_TTL_S = 6 * 3600
# After a failure the service is left alone for this long, then twice as long, and so on.
SEA_RETRY_S = 30 * 60
SEA_MAX_AGE_S = 24 * 3600
# Whatever a fetch is for (a new route, a first request after a restart), two never
# begin closer together than this: each is most of a minute's allowance.
SEA_MIN_GAP_S = 120
# Nor more than this many in an hour or a day, whatever asks for them: at up to 580
# points each, that is 4,640 of the 5,000 allowed an hour and 8,120 of the 10,000 a
# day. Ordinary use is eight a day (two forecasts, each renewed every six hours).
SEA_MAX_PER_HOUR = 8
SEA_MAX_PER_DAY = 14
# All batches of one fetch together. The page stops waiting after half a minute.
SEA_DEADLINE_S = 25

# In production a request passes Traefik, then the front end's nginx. Each appends
# the address it received the request from to X-Forwarded-For, so the visitor is
# the second entry from the end, whatever the visitor wrote into the header.
TRUSTED_PROXY_HOPS = int(os.getenv("VOYAGE_TRUSTED_PROXY_HOPS", "2"))


class _LimitedBodyRoute(APIRoute):
    """Refuses oversized request bodies before anything reads or parses them.

    FastAPI parses a JSON body before it checks who is asking, so without this a
    stranger could make the server parse megabytes of JSON.
    """

    def get_route_handler(self):
        handler = super().get_route_handler()

        async def limited(request: Request):
            limit = JSON_BODY_LIMIT
            if request.method == "PUT" and "/photos/" in request.url.path:
                limit = core.MAX_UPLOAD_BYTES
            elif request.method == "PUT" and "/videos/" in request.url.path:
                limit = VIDEO_PART_BYTES
            declared = request.headers.get("content-length", "")
            if declared.isdigit() and int(declared) > limit:
                return JSONResponse(status_code=413, content={"detail": "That is too large"})

            received = 0
            receive = request.receive

            async def counted():
                nonlocal received
                message = await receive()
                if message["type"] == "http.request":
                    received += len(message.get("body") or b"")
                    if received > limit:
                        raise HTTPException(413, "That is too large")
                return message

            return await handler(Request(request.scope, counted))

        return limited


router = APIRouter(prefix="/voyage", tags=["voyage"], route_class=_LimitedBodyRoute)

# --------------------------------------------------------------------------- process state

limiter = core.RateLimiter()
_public_cache = {"at": 0.0, "payload": None, "built": -1, "version": 0}
_weather_cache: dict = {}
_weather_pending: set = set()
def _nothing_of_the_sea(key=None) -> dict:
    return {
        "key": key,
        "recalled": False,
        "checked": None,
        "fetched": None,
        "body": None,
        "failures": 0,
    }


# The forecast in hand of each layer (waves, wind), for the grid `key`. Times are
# seconds since 1970, because all of it is also kept in the database: a restart
# must not cost a fetch.
_sea = {layer: _nothing_of_the_sea() for layer in core.SEA_LAYERS}
# When fetches began in the last day (oldest first), whatever they were for, and
# which forecast is being fetched at this moment.
_sea_starts = {"recent": [], "running": None}
_background: set = set()
_locks: dict = {}
_admin_waiting = 0
_indexes_ready = False


def reset_runtime_state() -> None:
    """Forget caches and counters. Used by the tests."""
    global _indexes_ready, _admin_waiting
    limiter.reset()
    _weather_cache.clear()
    _weather_pending.clear()
    for layer in _sea:
        _sea[layer] = _nothing_of_the_sea()
    _sea_starts.update({"recent": [], "running": None})
    _locks.clear()
    _public_cache.update({"at": 0.0, "payload": None, "built": -1, "version": 0})
    _admin_waiting = 0
    _indexes_ready = False


def _changed() -> None:
    """Something the public page shows has changed."""
    _public_cache["version"] += 1


def _lock(name: str) -> asyncio.Lock:
    key = (name, id(asyncio.get_running_loop()))
    if key not in _locks:
        _locks[key] = asyncio.Lock()
    return _locks[key]


def get_db():
    return core.connect_db()


async def _ensure_indexes(db) -> None:
    global _indexes_ready
    if _indexes_ready:
        return
    try:
        await db.voyage_keys.create_index("key_hash", unique=True)
        await db.voyage_positions.create_index("t")
        await db.voyage_positions.create_index([("key_id", 1), ("t", 1)], unique=True)
        await db.voyage_entries.create_index("t")
        await db.voyage_video_chunks.create_index("video_id")
        _indexes_ready = True
    except Exception as error:
        logger.warning("Could not create voyage indexes: %s", error)


# --------------------------------------------------------------------------- who is asking


def _client_id(request: Request) -> str:
    hops = [hop.strip() for hop in request.headers.get("x-forwarded-for", "").split(",")]
    hops = [hop for hop in hops if hop]
    if TRUSTED_PROXY_HOPS > 0 and len(hops) >= TRUSTED_PROXY_HOPS:
        return hops[-TRUSTED_PROXY_HOPS]
    return request.client.host if request.client else "?"


def _basic_credentials(value: str) -> Optional[Tuple[str, str]]:
    """The user name and password of a Basic header, or None when it holds no such pair."""
    try:
        raw = base64.b64decode(value)
    except ValueError:
        return None
    try:
        decoded = raw.decode("utf-8")
    except UnicodeDecodeError:
        # Some apps send it in Latin-1. Only the user name can differ: a key is plain ASCII.
        decoded = raw.decode("latin-1")
    user, colon, password = decoded.partition(":")
    return (user, password) if colon else None


def _presented_key(request: Request) -> Optional[str]:
    """The key, from a Bearer header, the password of Basic auth, or X-Voyage-Key.

    Without the blank a key often picks up when it is pasted on a phone: a key
    has none of its own.
    """
    scheme, _, value = request.headers.get("authorization", "").partition(" ")
    scheme, value = scheme.lower(), value.strip()
    if scheme == "bearer" and value:
        return value
    if scheme == "basic" and value:
        credentials = _basic_credentials(value)
        return (credentials[1].strip() or None) if credentials else None
    return request.headers.get("x-voyage-key", "").strip() or None


def _why_refused(request: Request, key: Optional[str], doc: Optional[dict]) -> str:
    """Why a key was refused, for whoever is setting a device up. Never the key, nor
    anything else the caller wrote: the address is given as the code names it."""
    route = getattr(request.scope.get("route"), "path", "a voyage address")
    scheme, _, value = request.headers.get("authorization", "").partition(" ")
    if key and doc:
        why = "the key has been switched off"
    elif key:
        why = f"a key of {len(key)} characters that matches no link"
    elif scheme.lower() == "basic" and _basic_credentials(value.strip()):
        # What an app with the password field left empty sends.
        why = "a user name was sent with no password"
    elif request.headers.get("authorization") or request.headers.get("x-voyage-key"):
        why = "something was sent, but no key could be read from it"
    else:
        why = "no key was sent"
    return f"Key refused on {route}: {why}"


def _key_auth(*kinds: str):
    async def dependency(request: Request, db=Depends(get_db)) -> dict:
        await _ensure_indexes(db)
        key = _presented_key(request)
        doc = await db.voyage_keys.find_one({"key_hash": core.hash_key(key)}) if key else None
        if not doc or doc.get("revoked_at"):
            logger.info(_why_refused(request, key, doc))
            raise HTTPException(401, "This link is not valid, or it has been switched off")
        if doc["kind"] not in kinds:
            raise HTTPException(403, "This key is not allowed to do that")
        await db.voyage_keys.update_one(
            {"_id": doc["_id"]}, {"$set": {"last_used_at": int(time.time())}}
        )
        return doc

    return dependency


crew_only = _key_auth("crew")
any_key = _key_auth("crew", "tracker")


async def require_admin(request: Request, db=Depends(get_db)) -> dict:
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "Sign in first")
    session = await db.voyage_admin_sessions.find_one({"_id": core.hash_key(token)})
    if not session or session["expires_at"] < time.time():
        raise HTTPException(401, "Sign in again")
    return session


async def _is_frozen(db) -> bool:
    state = await db.voyage_settings.find_one({"_id": "state"})
    return bool(state and state.get("frozen"))


async def _ensure_not_frozen(db) -> None:
    if await _is_frozen(db):
        raise HTTPException(423, "The log is paused for now. Nothing is lost; it will send later.")


# --------------------------------------------------------------------------- positions


async def _store_fix(
    db,
    key: dict,
    lat: float,
    lon: float,
    ts: int,
    accuracy: Optional[float] = None,
    sog_kn: Optional[float] = None,
    cog: Optional[float] = None,
    src: str = "tracker",
) -> Tuple[bool, str]:
    """Save one position unless it is plainly junk. Returns (stored, reason).

    Whether it fits the rest of the track is not judged here: that is decided
    when the public page is built, so one wrong position can never make the
    server refuse the right ones.
    """
    now = int(time.time())
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return False, "that position is not on the map"
    if abs(lat) < 0.001 and abs(lon) < 0.001:
        return False, "the device gave no position"
    if ts > now + FUTURE_SLACK_S:
        return False, "the device's clock is ahead"
    if ts < now - MAX_FIX_AGE_S:
        return False, "that position is too old"
    if accuracy is not None and accuracy > MAX_FIX_ACCURACY_M:
        return False, "that position is too inaccurate"

    if src == "tracker":
        crowded = await db.voyage_positions.find_one(
            {
                "key_id": key["_id"],
                "t": {"$gt": ts - MIN_TRACKER_SPACING_S, "$lt": ts + MIN_TRACKER_SPACING_S, "$ne": ts},
            },
            {"_id": 1},
        )
        if crowded:
            return False, "too close to another fix"

    await db.voyage_positions.update_one(
        {"key_id": key["_id"], "t": ts},
        {
            "$set": {
                "lat": round(lat, 6),
                "lon": round(lon, 6),
                "acc": accuracy,
                "sog": sog_kn,
                "cog": cog,
                "src": src,
                "received_at": now,
            },
            "$setOnInsert": {"_id": uuid.uuid4().hex},
        },
        upsert=True,
    )
    _changed()
    return True, "stored"


def _number(value) -> Optional[float]:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value) if math.isfinite(value) else None


@router.post("/track")
async def tracker_fix(request: Request, key: dict = Depends(any_key), db=Depends(get_db)):
    """Endpoint for the OwnTracks app in HTTP mode. It expects `[]` back."""
    await _ensure_not_frozen(db)
    if not limiter.allow(f"fixes:{key['_id']}", FIXES_PER_HOUR, 3600):
        raise HTTPException(429, "Too many positions at once")

    raw = await request.body()
    if not raw.strip():
        return []
    try:
        message = json.loads(raw)
    except ValueError:
        raise HTTPException(400, "Not JSON")
    # The app also sends status, waypoint and other messages. Take them and move on.
    if not isinstance(message, dict) or message.get("_type") != "location":
        return []

    lat, lon, tst = _number(message.get("lat")), _number(message.get("lon")), _number(message.get("tst"))
    if lat is None or lon is None or tst is None:
        return []
    speed_kmh = _number(message.get("vel"))
    stored, reason = await _store_fix(
        db,
        key,
        lat,
        lon,
        int(tst),
        accuracy=_number(message.get("acc")),
        sog_kn=None if speed_kmh is None else round(speed_kmh / 1.852, 1),
        cog=_number(message.get("cog")),
        src="tracker",
    )
    if not stored:
        logger.info("Did not keep a fix from %s: %s", key["name"], reason)
    return []


class PositionIn(BaseModel):
    lat: float = Field(ge=-90, le=90, allow_inf_nan=False)
    lon: float = Field(ge=-180, le=180, allow_inf_nan=False)
    t: Optional[str] = Field(None, max_length=40)
    accuracy: Optional[float] = Field(None, ge=0, allow_inf_nan=False)


@router.post("/positions")
async def send_position(payload: PositionIn, key: dict = Depends(crew_only), db=Depends(get_db)):
    await _ensure_not_frozen(db)
    if not limiter.allow(f"fixes:{key['_id']}", FIXES_PER_HOUR, 3600):
        raise HTTPException(429, "Too many positions at once")
    try:
        ts = core.parse_iso(payload.t) if payload.t else int(time.time())
    except ValueError:
        raise HTTPException(422, "The time is not a valid date")
    stored, reason = await _store_fix(
        db, key, payload.lat, payload.lon, ts, accuracy=payload.accuracy, src="manual"
    )
    return {"ok": True, "stored": stored, "reason": reason}


# --------------------------------------------------------------------------- crew


@router.get("/me")
async def who_am_i(key: dict = Depends(any_key), db=Depends(get_db)):
    return {"name": key["name"], "kind": key["kind"], "frozen": await _is_frozen(db)}


class DevicePosition(BaseModel):
    lat: float = Field(ge=-90, le=90, allow_inf_nan=False)
    lon: float = Field(ge=-180, le=180, allow_inf_nan=False)
    accuracy: Optional[float] = Field(None, ge=0, allow_inf_nan=False)


class EntryIn(BaseModel):
    id: str = Field(pattern=ID_PATTERN)
    written_at: str = Field(max_length=40)
    title: str = Field("", max_length=120)
    body: str = Field("", max_length=8000)
    position: Optional[DevicePosition] = None
    photo_ids: List[Annotated[str, Field(pattern=ID_PATTERN)]] = Field(
        default_factory=list, max_length=12
    )


@router.post("/entries")
async def save_entry(payload: EntryIn, key: dict = Depends(crew_only), db=Depends(get_db)):
    """Create a log entry. Sending the same `id` again updates it, so retries are safe."""
    await _ensure_not_frozen(db)

    title, body = payload.title.strip(), payload.body.strip()
    if not title and not body and not payload.photo_ids:
        raise HTTPException(422, "An entry needs a title, some text or a photo")
    try:
        ts = core.parse_iso(payload.written_at)
    except ValueError:
        raise HTTPException(422, "The time is not a valid date")
    now = int(time.time())
    if ts > now + FUTURE_SLACK_S:
        ts = now

    existing = await db.voyage_entries.find_one(
        {"_id": payload.id}, {"key_id": 1, "lat": 1, "lon": 1, "photos": 1}
    )
    if existing and existing["key_id"] != key["_id"]:
        raise HTTPException(409, "That entry belongs to someone else")
    # An entry that is already there can be corrected however old it is.
    if not existing and ts < now - MAX_ENTRY_AGE_S:
        raise HTTPException(422, "This entry is too old to add")

    if not limiter.allow(f"entries:{key['_id']}", ENTRIES_PER_HOUR, 3600):
        raise HTTPException(429, "Too many entries in an hour")

    # The photos' and videos' sizes are copied onto the entry, so showing the
    # logbook never has to open the (large) documents that hold them.
    photo_ids = list(dict.fromkeys(payload.photo_ids))
    photos = []
    if photo_ids:
        mine = {"_id": {"$in": photo_ids}, "key_id": key["_id"]}
        found = await db.voyage_photos.find(mine, {"w": 1, "h": 1, "has_max": 1}).to_list(
            length=None
        )
        films = await db.voyage_videos.find(
            {**mine, "complete": True}, {"w": 1, "h": 1, "dur": 1, "poster": 1}
        ).to_list(length=None)
        refs = {photo["_id"]: _photo_ref(photo) for photo in found}
        refs.update({video["_id"]: _video_ref(video) for video in films})
        missing = [photo_id for photo_id in photo_ids if photo_id not in refs]
        if missing:
            return JSONResponse(
                status_code=409,
                content={"detail": "Some photos have not arrived yet", "missing_photos": missing},
            )
        photos = [refs[photo_id] for photo_id in photo_ids]

    # A position from the device counts only if it is real GPS; otherwise the
    # public page reads the entry's position off the track. An entry sent again
    # (a retry, or a correction) keeps the position it already had.
    lat = lon = None
    if existing:
        lat, lon = existing.get("lat"), existing.get("lon")
    device = payload.position
    if device and device.accuracy is not None and device.accuracy <= MAX_DEVICE_ACCURACY_M:
        stored, _ = await _store_fix(
            db, key, device.lat, device.lon, ts, accuracy=device.accuracy, src="entry"
        )
        if stored:
            lat, lon = round(device.lat, 6), round(device.lon, 6)

    await db.voyage_entries.update_one(
        {"_id": payload.id},
        {
            "$set": {
                "t": ts,
                "title": title,
                "body": body,
                "text_revision": voyage_translation.revision(title, body),
                "lat": lat,
                "lon": lon,
                "photos": photos,
                "author": key["name"],
                "key_id": key["_id"],
                "updated_at": now,
            },
            "$setOnInsert": {"created_at": now},
        },
        upsert=True,
    )
    # Photos and videos taken off the entry in a correction are not kept.
    if existing:
        await _remove_media(
            db, [ref for ref in existing.get("photos", []) if ref["id"] not in photo_ids]
        )
    _changed()
    return {"ok": True, "id": payload.id}


@router.get("/entries/mine")
async def my_entries(key: dict = Depends(crew_only), db=Depends(get_db)):
    """What this person has in the logbook, newest first, to correct or remove."""
    docs = (
        await db.voyage_entries.find({"key_id": key["_id"]})
        .sort("t", -1)
        .to_list(length=MY_ENTRIES_LIMIT)
    )
    return {
        "entries": [
            {
                "id": doc["_id"],
                "time": core.to_iso(doc["t"]),
                "title": doc.get("title", ""),
                "body": doc.get("body", ""),
                "photos": doc.get("photos", []),
            }
            for doc in docs
        ]
    }


@router.delete("/entries/{entry_id}")
async def delete_my_entry(entry_id: str, key: dict = Depends(crew_only), db=Depends(get_db)):
    """Remove one of this person's own entries, with its photos and videos."""
    await _ensure_not_frozen(db)
    entry = await db.voyage_entries.find_one({"_id": entry_id}) if ID_RE.fullmatch(entry_id) else None
    if not entry:
        raise HTTPException(404, "No such entry")
    if entry.get("key_id") != key["_id"]:
        raise HTTPException(409, "That entry belongs to someone else")
    await _remove_entry(db, entry)
    return {"ok": True}


def _photo_ref(photo: dict) -> dict:
    ref = {"id": photo["_id"], "w": photo["w"], "h": photo["h"]}
    if photo.get("has_max"):
        ref["max"] = True
    return ref


def _video_ref(video: dict) -> dict:
    return {
        "id": video["_id"],
        "kind": "video",
        "w": video.get("w", 0),
        "h": video.get("h", 0),
        "dur": video.get("dur", 0),
        "poster": video.get("poster"),
    }


async def _remove_media(db, refs: List[dict]) -> None:
    """Delete the photos and videos these references point at."""
    videos = [ref["id"] for ref in refs if ref.get("kind") == "video"]
    photos = [ref["id"] for ref in refs if ref.get("kind") != "video"]
    photos += [ref["poster"] for ref in refs if ref.get("kind") == "video" and ref.get("poster")]
    if photos:
        await db.voyage_photos.delete_many({"_id": {"$in": photos}})
    if videos:
        await db.voyage_videos.delete_many({"_id": {"$in": videos}})
        await db.voyage_video_chunks.delete_many({"video_id": {"$in": videos}})


async def _remove_entry(db, entry: dict) -> None:
    """Remove an entry, its photos and videos, and the position it brought with it."""
    await _remove_media(db, entry.get("photos", []))
    await db.voyage_positions.delete_many(
        {"key_id": entry.get("key_id"), "t": entry["t"], "src": "entry"}
    )
    await db.voyage_entries.delete_one({"_id": entry["_id"]})
    _changed()


@router.put("/photos/{photo_id}")
async def upload_photo(
    photo_id: str,
    request: Request,
    quality: str = "low",
    key: dict = Depends(crew_only),
    db=Depends(get_db),
):
    """Upload one photo as the raw request body. The same `photo_id` can be retried.

    `quality=max` also keeps the photo at up to 3840 px, for whoever opens it in
    full; the page itself always shows the 1600 px one.
    """
    await _ensure_not_frozen(db)
    if not ID_RE.fullmatch(photo_id):
        raise HTTPException(422, "Bad photo id")

    existing = await db.voyage_photos.find_one(
        {"_id": photo_id}, {"key_id": 1, "w": 1, "h": 1, "has_max": 1}
    )
    if existing:
        if existing["key_id"] != key["_id"]:
            raise HTTPException(409, "That photo belongs to someone else")
        return _photo_ref(existing)
    if await db.voyage_videos.find_one({"_id": photo_id}, {"_id": 1}):
        raise HTTPException(409, "That photo belongs to someone else")

    if not limiter.allow(f"photos:{key['_id']}", PHOTOS_PER_HOUR, 3600):
        raise HTTPException(429, "Too many photos in an hour")
    if await db.voyage_photos.estimated_document_count() >= MAX_PHOTOS_TOTAL:
        raise HTTPException(507, "Photo storage is full")

    data = await request.body()  # capped by _LimitedBodyRoute
    try:
        photo = await asyncio.to_thread(core.process_image, data, quality == "max")
    except core.ImageRejected as error:
        raise HTTPException(415, str(error))
    except core.ImageBusy as error:
        raise HTTPException(503, str(error))

    stored = {
        "_id": photo_id,
        "key_id": key["_id"],
        "data": photo["data"],
        "thumb": photo["thumb"],
        "w": photo["w"],
        "h": photo["h"],
        "created_at": int(time.time()),
    }
    if photo.get("max"):
        stored.update({"max": photo["max"], "has_max": True})
    try:
        await db.voyage_photos.insert_one(stored)
    except DuplicateKeyError:
        pass  # the same upload arrived twice at once
    return _photo_ref(stored)


# --------------------------------------------------------------------------- videos


def _video_type(start: bytes) -> Optional[str]:
    """Which kind of film these first bytes begin, of the kinds a browser can play."""
    if start[4:8] == b"ftyp":
        return "mov" if start[8:10] == b"qt" else "mp4"
    if start[:4] == b"\x1a\x45\xdf\xa3":
        return "webm"
    return None


@router.put("/videos/{video_id}/parts/{number}")
async def upload_video_part(
    video_id: str,
    number: int,
    request: Request,
    key: dict = Depends(crew_only),
    db=Depends(get_db),
):
    """Upload one part of a video as the raw request body, part 0 first.

    A video is stored as it is sent (the server has nothing to re-encode it
    with), so only files that begin as MP4, MOV or WebM are taken. Any part can
    be sent again.
    """
    await _ensure_not_frozen(db)
    if not ID_RE.fullmatch(video_id):
        raise HTTPException(422, "Bad video id")
    if not 0 <= number < MAX_VIDEO_PARTS:
        raise HTTPException(413, "This video is too large")

    video = await db.voyage_videos.find_one({"_id": video_id}, {"key_id": 1, "complete": 1})
    if video and video["key_id"] != key["_id"]:
        raise HTTPException(409, "That video belongs to someone else")
    if video and video.get("complete"):
        return {"ok": True, "complete": True}

    data = await request.body()  # capped by _LimitedBodyRoute
    if not data:
        raise HTTPException(422, "Empty upload")

    if not video:
        if number != 0:
            return JSONResponse(
                status_code=409,
                content={"detail": "Some parts of the video have not arrived yet", "missing_parts": [0]},
            )
        if await db.voyage_photos.find_one({"_id": video_id}, {"_id": 1}):
            raise HTTPException(409, "That video belongs to someone else")
        kind = _video_type(data[:16])
        if not kind:
            raise HTTPException(415, "Only MP4, MOV or WebM videos are accepted")
        if not limiter.allow(f"videos:{key['_id']}", VIDEOS_PER_HOUR, 3600):
            raise HTTPException(429, "Too many videos in an hour")
        kept = await db.voyage_videos.find({}, {"size": 1}).to_list(length=None)
        if (
            len(kept) >= MAX_VIDEOS_TOTAL
            or sum(item.get("size", 0) for item in kept) >= MAX_VIDEO_STORE_BYTES
        ):
            raise HTTPException(507, "Video storage is full")
        try:
            await db.voyage_videos.insert_one(
                {
                    "_id": video_id,
                    "key_id": key["_id"],
                    "type": kind,
                    "complete": False,
                    "created_at": int(time.time()),
                }
            )
        except DuplicateKeyError:
            pass  # the same part arrived twice at once

    await db.voyage_video_chunks.update_one(
        {"_id": f"{video_id}:{number}"},
        {"$set": {"video_id": video_id, "n": number, "size": len(data), "data": data}},
        upsert=True,
    )
    return {"ok": True, "complete": False}


class VideoDone(BaseModel):
    parts: int = Field(ge=1, le=MAX_VIDEO_PARTS)
    w: int = Field(0, ge=0, le=20000)
    h: int = Field(0, ge=0, le=20000)
    duration: float = Field(0, ge=0, le=86400, allow_inf_nan=False)
    poster_id: Optional[str] = Field(None, pattern=ID_PATTERN)


@router.post("/videos/{video_id}/finish")
async def finish_video(
    video_id: str, payload: VideoDone, key: dict = Depends(crew_only), db=Depends(get_db)
):
    """Close a video once all its parts are in. `poster_id` is a photo to show before it plays."""
    await _ensure_not_frozen(db)
    video = None
    if ID_RE.fullmatch(video_id):
        video = await db.voyage_videos.find_one({"_id": video_id})
    if video and video["key_id"] != key["_id"]:
        raise HTTPException(409, "That video belongs to someone else")
    if video and video.get("complete"):
        return _video_ref(video)

    parts = []
    if video:
        parts = await db.voyage_video_chunks.find(
            {"video_id": video_id}, {"n": 1, "size": 1}
        ).to_list(length=None)
    have = {part["n"]: part["size"] for part in parts}
    missing = [number for number in range(payload.parts) if number not in have]
    if missing:
        return JSONResponse(
            status_code=409,
            content={
                "detail": "Some parts of the video have not arrived yet",
                "missing_parts": missing,
            },
        )
    # Parts beyond the count belong to an earlier, longer attempt under the same id.
    await db.voyage_video_chunks.delete_many({"video_id": video_id, "n": {"$gte": payload.parts}})

    poster = None
    if payload.poster_id and await db.voyage_photos.find_one(
        {"_id": payload.poster_id, "key_id": key["_id"]}, {"_id": 1}
    ):
        poster = payload.poster_id
    sizes = [have[number] for number in range(payload.parts)]
    done = {
        "complete": True,
        "sizes": sizes,
        "size": sum(sizes),
        "w": payload.w,
        "h": payload.h,
        "dur": round(payload.duration, 1),
        "poster": poster,
    }
    await db.voyage_videos.update_one({"_id": video_id}, {"$set": done})
    return _video_ref({**video, **done})


# --------------------------------------------------------------------------- public


@router.get("/videos/{video_id}")
async def get_video(video_id: str, request: Request, db=Depends(get_db)):
    """A video, whole or the byte range asked for (phones only play what can be ranged)."""
    video = None
    if ID_RE.fullmatch(video_id):
        video = await db.voyage_videos.find_one({"_id": video_id, "complete": True})
    if not video:
        raise HTTPException(404, "No such video")

    size, sizes = video["size"], video["sizes"]
    start, end, status = 0, size - 1, 200
    asked = re.fullmatch(r"bytes=(\d*)-(\d*)", request.headers.get("range", "").strip())
    if asked and (asked[1] or asked[2]):
        if asked[1]:
            start = int(asked[1])
            end = min(int(asked[2]), size - 1) if asked[2] else size - 1
        else:
            start = max(0, size - int(asked[2]))
        if start > end or start >= size:
            return Response(status_code=416, headers={"Content-Range": f"bytes */{size}"})
        status = 206

    async def body():
        offset = 0
        for number, part_size in enumerate(sizes):
            if offset > end:
                break
            if offset + part_size > start:
                part = await db.voyage_video_chunks.find_one(
                    {"_id": f"{video_id}:{number}"}, {"data": 1}
                )
                if not part:
                    return
                yield bytes(part["data"])[max(0, start - offset) : end - offset + 1]
            offset += part_size

    headers = {
        "Accept-Ranges": "bytes",
        "Content-Length": str(end - start + 1),
        # A day, not for ever: a video that is deleted should disappear.
        "Cache-Control": "public, max-age=86400",
        "X-Content-Type-Options": "nosniff",
    }
    if status == 206:
        headers["Content-Range"] = f"bytes {start}-{end}/{size}"
    return StreamingResponse(
        body(), status_code=status, media_type=VIDEO_TYPES[video["type"]], headers=headers
    )


@router.get("/photos/{photo_id}")
async def get_photo(photo_id: str, size: str = "full", db=Depends(get_db)):
    field = "thumb" if size == "thumb" else "data"
    doc = None
    if ID_RE.fullmatch(photo_id):
        # `size=max` gives the largest version kept, which is the usual one for
        # a photo that was not sent at full quality.
        wanted = {"max": 1, "data": 1} if size == "max" else {field: 1}
        doc = await db.voyage_photos.find_one({"_id": photo_id}, wanted)
    if not doc:
        raise HTTPException(404, "No such photo")
    if size == "max" and doc.get("max"):
        field = "max"
    return Response(
        content=bytes(doc[field]),
        media_type="image/jpeg",
        headers={
            # A day, not for ever: a photo the admin deletes should disappear.
            "Cache-Control": "public, max-age=86400",
            "X-Content-Type-Options": "nosniff",
        },
    )


async def _refresh_weather(spot, lat: float, lon: float) -> None:
    now = time.monotonic()
    previous = _weather_cache.get(spot) or {}
    # Unless the service answers with a forecast, the last one is kept (it may still
    # be recent enough to show) and the failure is noted, so that the service is
    # asked again after the retry period and not at every visit.
    entry = {
        "checked": now,
        "ok": False,
        "weather": previous.get("weather"),
        "fetched": previous.get("fetched", now),
    }
    try:
        weather = await core.fetch_weather(lat, lon)
        if weather:
            entry.update({"ok": True, "weather": weather, "fetched": now})
    except Exception as error:
        logger.warning("Weather refresh failed: %s", error)
    finally:
        if len(_weather_cache) > 500:
            _weather_cache.clear()
        _weather_cache[spot] = entry
        _weather_pending.discard(spot)
    if entry["ok"]:
        _changed()


def _weather_for(lat: float, lon: float) -> Optional[dict]:
    """The cached forecast for a spot, if it is recent enough to pass for "now".

    Refreshed in the background, so no visitor ever waits for the weather service,
    and it is asked once however many are looking. The first visitor after a long
    quiet spell therefore gets no forecast rather than a stale one; the next does.
    """
    spot = (round(lat * 4), round(lon * 4))
    hit = _weather_cache.get(spot)
    now = time.monotonic()
    fresh = hit is not None and now - hit["checked"] < (
        WEATHER_TTL_S if hit["ok"] else WEATHER_RETRY_S
    )
    if not fresh and spot not in _weather_pending:
        _weather_pending.add(spot)
        task = asyncio.create_task(_refresh_weather(spot, lat, lon))
        _background.add(task)
        task.add_done_callback(_background.discard)
    if hit and hit["weather"] and now - hit["fetched"] < WEATHER_MAX_AGE_S:
        return hit["weather"]
    return None


async def _note_sea(db, record: str, fields: dict) -> bool:
    try:
        await db.voyage_sea.update_one({"_id": record}, {"$set": fields}, upsert=True)
        return True
    except Exception as error:
        logger.warning("Forecasts: %s could not be written down: %r", record, error)
        return False


async def _recall_sea(db, layer: str, key) -> bool:
    """What the database remembers, after a restart or a change of route.

    False when the database could not be read: nothing may be fetched then, as a
    fetch made just before would not be known of.
    """
    try:
        stored = await db.voyage_sea.find({}).to_list(length=None)
    except Exception as error:
        logger.warning("Forecasts: the stored ones could not be read: %r", error)
        return False

    now = time.time()
    for doc in stored:
        try:
            if doc.get("_id") == "starts":
                # A time in the future is a clock that has been set back: counted as now.
                known = {min(float(value), now) for value in doc.get("recent") or []}
                known.update(_sea_starts["recent"])
                _sea_starts["recent"] = sorted(t for t in known if now - t < 86400)
            elif doc.get("_id") == layer and tuple(doc.get("key") or ()) == key:
                body = doc.get("body")
                checked, fetched = doc.get("checked"), doc.get("fetched")
                recalled = {
                    "checked": None if checked is None else min(float(checked), now),
                    "fetched": None if fetched is None else min(float(fetched), now),
                    "body": bytes(body) if body is not None else None,
                    "failures": int(doc.get("failures") or 0),
                }
                _sea[layer].update(recalled)
        except (TypeError, ValueError) as error:
            logger.warning("Forecasts: a stored record could not be made sense of: %r", error)
            if doc.get("_id") == "starts":
                # What it said is lost. To be safe, as if a fetch had only just begun.
                _sea_starts["recent"] = sorted({*_sea_starts["recent"], now})
    return True


def _sea_wait() -> float:
    """How long until another fetch may begin: the gap, and the most in an hour and a day."""
    now = time.time()
    recent = [t for t in _sea_starts["recent"] if now - t < 86400]
    _sea_starts["recent"] = recent
    waits = [0.0]
    if recent:
        waits.append(recent[-1] + SEA_MIN_GAP_S - now)
    hour = [t for t in recent if now - t < 3600]
    if len(hour) >= SEA_MAX_PER_HOUR:
        waits.append(hour[-SEA_MAX_PER_HOUR] + 3600 - now)
    if len(recent) >= SEA_MAX_PER_DAY:
        waits.append(recent[-SEA_MAX_PER_DAY] + 86400 - now)
    return max(waits)


def _sea_begin(layer: str, key) -> float:
    """Marks a fetch as begun, at once, so that nothing else begins one meanwhile."""
    begun = time.time()
    _sea_starts["recent"].append(begun)
    _sea_starts["running"] = (layer, key)
    return begun


async def _refresh_sea(db, layer: str, grid: dict, key, begun: float) -> None:
    try:
        if not await _note_sea(db, "starts", {"recent": _sea_starts["recent"]}):
            # Unwritten, this fetch would be unknown after a restart, and another
            # could begin on its heels. Better none now.
            if begun in _sea_starts["recent"]:
                _sea_starts["recent"].remove(begun)
            return

        body = None
        try:
            forecast = await asyncio.wait_for(core.fetch_sea(grid, layer), SEA_DEADLINE_S)
            if forecast:
                body = json.dumps(
                    {
                        "layer": layer,
                        "fetched": core.to_iso(int(time.time())),
                        **grid,
                        "interval_h": core.SEA_INTERVAL_H,
                        # What `value` was multiplied by to be sent as a whole number.
                        "scale": core.SEA_LAYERS[layer]["figures"][0][2],
                        **forecast,
                    },
                    separators=(",", ":"),
                ).encode()
        except asyncio.CancelledError:
            # The request that was waiting for this went away. That says nothing
            # about the service, so it is not counted as a failure of it.
            raise
        except Exception as error:
            logger.warning("Forecast of %s: refresh failed: %r", layer, error)

        state = _sea[layer]
        # The route may have been changed while the service was answering.
        if state["key"] != key:
            return
        now = time.time()
        state["checked"] = now
        if body is None:
            state["failures"] += 1
        else:
            state.update({"body": body, "fetched": now, "failures": 0})
        await _note_sea(
            db,
            layer,
            {
                "key": list(key),
                "checked": state["checked"],
                "fetched": state["fetched"],
                "failures": state["failures"],
                "body": state["body"],
            },
        )
    finally:
        if _sea_starts["running"] == (layer, key):
            _sea_starts["running"] = None


def _sea_is_fresh(layer: str) -> bool:
    state = _sea[layer]
    if state["checked"] is None:
        return False
    wait = (
        SEA_TTL_S
        if state["failures"] == 0
        else min(SEA_TTL_S, SEA_RETRY_S * 2 ** (state["failures"] - 1))
    )
    return time.time() - state["checked"] < wait


def _sea_in_hand(layer: str) -> Optional[bytes]:
    """The forecast last fetched, unless it is too old to be drawn as the days ahead."""
    state = _sea[layer]
    if state["body"] is not None and time.time() - (state["fetched"] or 0) < SEA_MAX_AGE_S:
        return state["body"]
    return None


async def _sea_body(db, layer: str, grid: dict) -> Optional[bytes]:
    """The forecast of one layer for this grid, ready to send, fetched once for everyone.

    While there is one in hand, a refresh happens in the background and nobody
    waits for the service. With none in hand the first visitor waits for it, and
    anyone asking for the same one meanwhile waits for that same fetch. Anyone
    asking for another is told at once that it is not its turn: a fetch never
    begins within two minutes of the one before, whatever either was for, and as
    one fetch is given 25 seconds at most, two never run at once.
    """
    key = tuple(grid[name] for name in ("south", "west", "step", "rows", "cols"))
    if _sea[layer]["key"] != key or not _sea[layer]["recalled"]:
        async with _lock("sea-recall"):
            if _sea[layer]["key"] != key:
                _sea[layer] = _nothing_of_the_sea(key)
            if not _sea[layer]["recalled"]:
                if not await _recall_sea(db, layer, key):
                    return None
                _sea[layer]["recalled"] = True

    if not _sea_is_fresh(layer):
        if _sea_in_hand(layer) is not None:
            if _sea_wait() <= 0:
                begun = _sea_begin(layer, key)
                task = asyncio.create_task(_refresh_sea(db, layer, grid, key, begun))
                _background.add(task)
                task.add_done_callback(_background.discard)
        elif _sea_starts["running"] == (layer, key):
            # This very forecast is on its way: wait for it rather than be sent away.
            async with _lock("sea"):
                pass
        elif _sea_wait() <= 0:
            async with _lock("sea"):
                # Whoever waited here may find the work done, or the route changed.
                if _sea[layer]["key"] == key and not _sea_is_fresh(layer) and _sea_wait() <= 0:
                    await _refresh_sea(db, layer, grid, key, _sea_begin(layer, key))
    return _sea_in_hand(layer) if _sea[layer]["key"] == key else None


def _public_settings(main: dict) -> dict:
    return {
        "eyebrow": main.get("eyebrow", ""),
        # The pages come in English and Romanian. The small heading and each port
        # (`name_ro`, inside the port) can have a Romanian version; empty means
        # the Romanian page shows the first one.
        "eyebrow_ro": main.get("eyebrow_ro", ""),
        "boat_name": main.get("boat_name", ""),
        "origin": main["origin"],
        "destination": main["destination"],
        "departure": core.to_iso(main.get("departure_ts")),
        "arrived_at": core.to_iso(main.get("arrived_ts")),
        "cancelled": bool(main.get("cancelled")),
        "planned_route": main.get("planned_route", []),
    }


async def _public_fixes(db, main: Optional[dict], now: int) -> List[core.Fix]:
    """What may be drawn: recorded between departure and arrival, and believable."""
    departure = (main or {}).get("departure_ts")
    if departure is None or departure > now:
        return []
    window = {"$gte": departure}
    if main.get("arrived_ts") is not None:
        window["$lte"] = main["arrived_ts"]
    docs = (
        await db.voyage_positions.find({"t": window}, {"t": 1, "lat": 1, "lon": 1})
        .sort("t", 1)
        .to_list(length=None)
    )
    return core.plausible_track(
        [(doc["t"], doc["lat"], doc["lon"]) for doc in docs], max_speed_kn=MAX_SPEED_KN
    )


async def _build_public(db) -> dict:
    now = int(time.time())
    payload = {
        "server_time": core.to_iso(now),
        "status": "not_configured",
        "voyage": None,
        "track": [],
        "entries": [],
        "weather": None,
        # Whether there is a wave forecast to lay over the map (GET /sea).
        "sea": False,
    }
    main = await db.voyage_settings.find_one({"_id": "main"})
    if not main:
        return payload

    departure, arrived = main.get("departure_ts"), main.get("arrived_ts")
    cancelled = bool(main.get("cancelled"))
    # A crossing that is off is not followed: no track, no weather, no forecast,
    # whatever positions may still arrive. The logbook stays.
    started = not cancelled and departure is not None and departure <= now
    if cancelled:
        payload["status"] = "cancelled"
    elif not started:
        payload["status"] = "planned"
    elif arrived is not None and arrived <= now:
        payload["status"] = "arrived"
    else:
        payload["status"] = "under_way"
    payload["voyage"] = _public_settings(main)
    payload["sea"] = (
        payload["status"] not in ("arrived", "cancelled")
        and core.sea_grid(main.get("planned_route", [])) is not None
    )

    fixes = [] if cancelled else await _public_fixes(db, main, now)
    times = [fix[0] for fix in fixes]
    payload["track"] = [[lat, lon, ts] for ts, lat, lon in core.thin(fixes, MAX_TRACK_POINTS)]

    entry_docs = (
        await db.voyage_entries.find({}, {"key_id": 0}).sort("t", 1).to_list(length=None)
    )
    for doc in entry_docs:
        pos = None
        at_sea = started and doc["t"] >= departure and (arrived is None or doc["t"] <= arrived)
        if at_sea:
            pos = core.position_at(fixes, doc["t"], times)
            if doc.get("lat") is not None:
                own = [doc["lat"], doc["lon"]]
                # The entry's own GPS wins unless the track puts the boat somewhere else.
                if pos is None or core.distance_nm(*own, *pos) <= ENTRY_TRACK_TOLERANCE_NM:
                    pos = own
        payload["entries"].append(
            {
                "id": doc["_id"],
                "translation": doc.get("translation") if doc.get("translation_revision") == doc.get("text_revision", "legacy") else None,
                "time": core.to_iso(doc["t"]),
                "pos": pos,
                "title": doc.get("title", ""),
                "body": doc.get("body", ""),
                "author": doc.get("author", ""),
                "photos": doc.get("photos", []),
            }
        )

    if payload["status"] == "under_way" and fixes and now - fixes[-1][0] < WEATHER_MAX_FIX_AGE_S:
        payload["weather"] = _weather_for(fixes[-1][1], fixes[-1][2])
    elif payload["status"] == "planned":
        # Before departure: at the port the crossing starts from, which is public
        # anyway. Never the boat's real whereabouts, which are not published yet.
        payload["weather"] = _weather_for(main["origin"]["lat"], main["origin"]["lon"])
    return payload


def _public_is_fresh() -> bool:
    return (
        _public_cache["payload"] is not None
        and _public_cache["built"] == _public_cache["version"]
        and time.monotonic() - _public_cache["at"] < PUBLIC_CACHE_S
    )


@router.get("")
async def public_voyage(response: Response, db=Depends(get_db)):
    await _ensure_indexes(db)
    response.headers["Cache-Control"] = "public, max-age=30"
    if _public_is_fresh():
        return _public_cache["payload"]

    lock = _lock("public")
    if lock.locked() and _public_cache["payload"] is not None:
        # Someone is already rebuilding it: the previous version will do for now.
        return _public_cache["payload"]
    async with lock:
        if not _public_is_fresh():
            version = _public_cache["version"]
            payload = await _build_public(db)
            _public_cache.update({"payload": payload, "built": version, "at": time.monotonic()})
        return _public_cache["payload"]


@router.get("/sea")
async def sea_forecast(layer: str = "waves", db=Depends(get_db)):
    """Waves or wind over the ocean around the planned route, for the map's overlay."""
    main = await db.voyage_settings.find_one({"_id": "main"})
    grid = core.sea_grid(main.get("planned_route", [])) if main else None
    arrived = main.get("arrived_ts") if main else None
    if (
        layer not in core.SEA_LAYERS
        or grid is None
        or (arrived is not None and arrived <= int(time.time()))
    ):
        raise HTTPException(404, "There is no such forecast for this voyage")

    body = await _sea_body(db, layer, grid)
    if body is None:
        answer = {"detail": "The forecast is not available right now"}
        if not _sea_is_fresh(layer):
            # Not a failure: it has not been its turn yet. Worth asking again then.
            answer["retry_in"] = math.ceil(_sea_wait()) + 2
        return JSONResponse(status_code=503, content=answer)
    # One that is due to be replaced (a newer one is being fetched, or will be at
    # the next turn) is not to be kept by browsers for long.
    keep = 900 if _sea_is_fresh(layer) else 60
    return Response(
        content=body,
        media_type="application/json",
        headers={"Cache-Control": f"public, max-age={keep}"},
    )


# --------------------------------------------------------------------------- admin


class LoginIn(BaseModel):
    password: str = Field(max_length=200)


@router.post("/admin/login")
async def admin_login(payload: LoginIn, request: Request, db=Depends(get_db)):
    """Check the admin password.

    Guessing is held back in three ways: five tries per connection in 15 minutes
    (counted before the check starts, so a burst cannot slip through), one check
    at a time with a short queue, and a pause before every check once many wrong
    passwords have come in from anywhere. The right password is never locked out
    by other people's wrong ones.
    """
    global _admin_waiting
    await _ensure_indexes(db)
    bucket = f"admintry:{_client_id(request)}"
    if not limiter.allow(bucket, ADMIN_TRIES_PER_CLIENT, ADMIN_LOCK_S):
        raise HTTPException(429, "Too many tries from this connection. Wait 15 minutes.")
    if _admin_waiting > ADMIN_QUEUE:
        limiter.unhit(bucket)
        raise HTTPException(429, "Sign-in is busy. Try again in a moment.")

    _admin_waiting += 1
    try:
        async with _lock("admin"):
            if limiter.count("adminfail", ADMIN_LOCK_S) >= ADMIN_SLOW_AFTER:
                await asyncio.sleep(ADMIN_SLOW_S)
            record = (await db.voyage_settings.find_one({"_id": "admin"}) or {}).get("password")
            if not record:
                limiter.unhit(bucket)
                raise HTTPException(503, "No admin password has been set on the server yet")
            correct = await asyncio.to_thread(core.verify_password, payload.password, record)
    finally:
        _admin_waiting -= 1

    if not correct:
        limiter.hit("adminfail")
        raise HTTPException(401, "Wrong password")
    limiter.unhit(bucket)

    now = int(time.time())
    token = core.new_key()
    await db.voyage_admin_sessions.delete_many({"expires_at": {"$lt": now}})
    await db.voyage_admin_sessions.insert_one(
        {"_id": core.hash_key(token), "expires_at": now + ADMIN_SESSION_S}
    )
    return {"token": token, "expires_at": core.to_iso(now + ADMIN_SESSION_S)}


@router.post("/admin/logout")
async def admin_logout(session: dict = Depends(require_admin), db=Depends(get_db)):
    await db.voyage_admin_sessions.delete_one({"_id": session["_id"]})
    return {"ok": True}


@router.get("/admin/state")
async def admin_state(_: dict = Depends(require_admin), db=Depends(get_db)):
    now = int(time.time())
    main = await db.voyage_settings.find_one({"_id": "main"})
    keys = await db.voyage_keys.find({}).sort("created_at", 1).to_list(length=None)
    names = {key["_id"]: key["name"] for key in keys}

    last = await db.voyage_positions.find({}).sort("t", -1).limit(20).to_list(length=20)
    entries = (
        await db.voyage_entries.find({}, {"body": 0}).sort("t", -1).to_list(length=None)
    )

    return {
        "server_time": core.to_iso(now),
        "settings": _public_settings(main) if main else None,
        "frozen": await _is_frozen(db),
        "keys": [
            {
                "id": key["_id"],
                "name": key["name"],
                "kind": key["kind"],
                "created_at": core.to_iso(key.get("created_at")),
                "revoked_at": core.to_iso(key.get("revoked_at")),
                "last_used_at": core.to_iso(key.get("last_used_at")),
            }
            for key in keys
        ],
        "entries": [
            {
                "id": entry["_id"],
                "time": core.to_iso(entry["t"]),
                "title": entry.get("title", ""),
                "author": entry.get("author", ""),
                "photo_count": len(entry.get("photos", [])),
            }
            for entry in entries
        ],
        "positions": {
            "total": await db.voyage_positions.count_documents({}),
            "public_total": len(await _public_fixes(db, main, now)),
            "last": [
                {
                    "id": fix["_id"],
                    "time": core.to_iso(fix["t"]),
                    "lat": fix["lat"],
                    "lon": fix["lon"],
                    "src": fix.get("src", ""),
                    "by": names.get(fix.get("key_id"), "?"),
                }
                for fix in last
            ],
        },
        "photos": {"count": await db.voyage_photos.estimated_document_count()},
    }


class PortIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    # Not sent at all by an admin page loaded before the Romanian names existed:
    # see _romanian below for what is stored then.
    name_ro: Optional[str] = Field(None, max_length=60)
    lat: float = Field(ge=-90, le=90, allow_inf_nan=False)
    lon: float = Field(ge=-180, le=180, allow_inf_nan=False)


class SettingsIn(BaseModel):
    eyebrow: str = Field("", max_length=80)
    eyebrow_ro: Optional[str] = Field(None, max_length=80)
    boat_name: str = Field("", max_length=80)
    origin: PortIn
    destination: PortIn
    departure: Optional[str] = Field(None, max_length=40)
    arrived_at: Optional[str] = Field(None, max_length=40)
    # The crossing is off. Left out by an admin page that does not know of it: kept as stored.
    cancelled: Optional[bool] = None
    planned_route: List[Tuple[float, float]] = Field(default_factory=list, max_length=200)


def _romanian(given: Optional[str], text: str, stored_text, stored_romanian) -> str:
    """The Romanian version of a text to store with it.

    The one the admin page sent, if it sent one (an empty one clears it). A page
    that knows nothing of Romanian versions sends none: the stored one is kept
    then, as long as the text it translates has not changed.
    """
    if given is not None:
        return given.strip()
    return (stored_romanian or "") if text == stored_text else ""


def _optional_time(value: Optional[str], label: str) -> Optional[int]:
    if not value or not value.strip():
        return None
    try:
        return core.parse_iso(value)
    except ValueError:
        raise HTTPException(422, f"{label} is not a valid date and time")


@router.put("/admin/settings")
async def save_settings(payload: SettingsIn, _: dict = Depends(require_admin), db=Depends(get_db)):
    departure = _optional_time(payload.departure, "Departure")
    arrived = _optional_time(payload.arrived_at, "Arrival")
    if arrived is not None and (departure is None or arrived < departure):
        raise HTTPException(422, "Arrival has to be after departure")

    route = [[lat, lon] for lat, lon in payload.planned_route]
    if any(
        not (math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180)
        for lat, lon in route
    ):
        raise HTTPException(422, "A route point is outside the map")
    route = [[round(lat, 5), round(lon, 5)] for lat, lon in route]
    origin, destination = payload.origin.model_dump(), payload.destination.model_dump()
    stored = await db.voyage_settings.find_one({"_id": "main"}) or {}
    for port, which in ((origin, "origin"), (destination, "destination")):
        port["name"] = port["name"].strip()
        if not port["name"]:
            raise HTTPException(422, "A port needs a name")
        before = stored.get(which) or {}
        port["name_ro"] = _romanian(
            port["name_ro"], port["name"], before.get("name"), before.get("name_ro")
        )
    eyebrow = payload.eyebrow.strip()
    if len(route) < 2:
        route = [[origin["lat"], origin["lon"]], [destination["lat"], destination["lon"]]]

    await db.voyage_settings.update_one(
        {"_id": "main"},
        {
            "$set": {
                "eyebrow": eyebrow,
                "eyebrow_ro": _romanian(
                    payload.eyebrow_ro, eyebrow, stored.get("eyebrow"), stored.get("eyebrow_ro")
                ),
                "boat_name": payload.boat_name.strip(),
                "origin": origin,
                "destination": destination,
                "departure_ts": departure,
                "arrived_ts": arrived,
                "cancelled": bool(
                    stored.get("cancelled") if payload.cancelled is None else payload.cancelled
                ),
                "planned_route": route,
            }
        },
        upsert=True,
    )
    _changed()
    return {"ok": True}


class KeyIn(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    kind: Literal["crew", "tracker"] = "crew"


@router.post("/admin/keys")
async def create_key(payload: KeyIn, _: dict = Depends(require_admin), db=Depends(get_db)):
    """Make a new secret link. The key itself is returned once and never stored."""
    if await db.voyage_keys.count_documents({"revoked_at": None}) >= MAX_ACTIVE_KEYS:
        raise HTTPException(409, "Too many active links. Switch one off first.")
    key = core.new_key()
    doc = {
        "_id": uuid.uuid4().hex,
        "name": payload.name.strip(),
        "kind": payload.kind,
        "key_hash": core.hash_key(key),
        "created_at": int(time.time()),
        "revoked_at": None,
        "last_used_at": None,
    }
    await db.voyage_keys.insert_one(doc)
    return {"id": doc["_id"], "name": doc["name"], "kind": doc["kind"], "key": key}


@router.post("/admin/keys/{key_id}/revoke")
async def revoke_key(key_id: str, _: dict = Depends(require_admin), db=Depends(get_db)):
    result = await db.voyage_keys.update_one(
        {"_id": key_id, "revoked_at": None}, {"$set": {"revoked_at": int(time.time())}}
    )
    if result.matched_count == 0:
        raise HTTPException(404, "No active link with that id")
    return {"ok": True}


class FreezeIn(BaseModel):
    frozen: bool


@router.post("/admin/freeze")
async def set_freeze(payload: FreezeIn, _: dict = Depends(require_admin), db=Depends(get_db)):
    await db.voyage_settings.update_one(
        {"_id": "state"}, {"$set": {"frozen": payload.frozen}}, upsert=True
    )
    return {"ok": True, "frozen": payload.frozen}


@router.delete("/admin/entries/{entry_id}")
async def delete_entry(entry_id: str, _: dict = Depends(require_admin), db=Depends(get_db)):
    """Remove an entry, its photos and videos, and the position it brought with it."""
    entry = await db.voyage_entries.find_one({"_id": entry_id})
    if not entry:
        raise HTTPException(404, "No such entry")
    await _remove_entry(db, entry)
    return {"ok": True}


@router.delete("/admin/positions/{position_id}")
async def delete_position(position_id: str, _: dict = Depends(require_admin), db=Depends(get_db)):
    result = await db.voyage_positions.delete_one({"_id": position_id})
    if result.deleted_count == 0:
        raise HTTPException(404, "No such position")
    _changed()
    return {"ok": True}


class PeriodIn(BaseModel):
    start: str = Field(max_length=40)
    end: str = Field(max_length=40)


@router.post("/admin/positions/delete-period")
async def delete_positions_in_period(
    payload: PeriodIn, _: dict = Depends(require_admin), db=Depends(get_db)
):
    """Delete every position recorded between two times, wherever it came from."""
    try:
        start, end = core.parse_iso(payload.start), core.parse_iso(payload.end)
    except ValueError:
        raise HTTPException(422, "Give both times as a date and time")
    if end < start:
        raise HTTPException(422, "The end has to be after the start")
    result = await db.voyage_positions.delete_many({"t": {"$gte": start, "$lte": end}})
    _changed()
    return {"ok": True, "deleted": result.deleted_count}

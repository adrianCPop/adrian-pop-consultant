"""Route-level tests for the voyage tracker API.

Runs against an in-memory MongoDB stand-in, so no services are needed:

    .venv/bin/python -m pytest tests/test_voyage_api.py -q

To run the same tests against a real MongoDB (each test gets its own database,
dropped afterwards), point VOYAGE_TEST_MONGO_URL at it:

    VOYAGE_TEST_MONGO_URL=mongodb://127.0.0.1:27019 .venv/bin/python -m pytest tests/test_voyage_api.py -q
"""
import asyncio
import base64
import io
import json
import os
import sys
import time
import uuid
from pathlib import Path

import httpx
import pytest
from fastapi import APIRouter, FastAPI
from fastapi.testclient import TestClient
from mongomock_motor import AsyncMongoMockClient
from motor.motor_asyncio import AsyncIOMotorClient
from PIL import Image
from pymongo import MongoClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from routes import voyage as voyage_routes  # noqa: E402
from services import voyage_core  # noqa: E402

ADMIN_PASSWORD = "test-only admin password"
REAL_MONGO_URL = os.getenv("VOYAGE_TEST_MONGO_URL")
HOUR = 3600
NOW = int(time.time())

# A fix two days out of Las Palmas, and others near it.
LAT, LON = 24.85, -19.2


def iso(ts: int) -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(ts))


def jpeg_bytes(width: int = 3000, height: int = 2000, exif: bool = False) -> bytes:
    image = Image.new("RGB", (width, height), (20, 90, 160))
    buffer = io.BytesIO()
    if exif:
        data = Image.Exif()
        data[0x010F] = "SecretCameraMaker"
        image.save(buffer, "JPEG", exif=data)
    else:
        image.save(buffer, "JPEG")
    return buffer.getvalue()


class Ctx:
    def __init__(self, client: TestClient, stored_keys):
        self.client = client
        self.stored_keys = stored_keys  # callable: the key documents as stored
        self.admin = {}

    def login(self) -> None:
        res = self.client.post("/api/voyage/admin/login", json={"password": ADMIN_PASSWORD})
        assert res.status_code == 200, res.text
        self.admin = {"Authorization": f"Bearer {res.json()['token']}"}

    def configure(self, departure_h: float = -48, **overrides) -> None:
        body = {
            "eyebrow": "Atlantic crossing",
            "boat_name": "Test Boat",
            "origin": {"name": "Las Palmas", "lat": 28.13, "lon": -15.43},
            "destination": {"name": "Saint Lucia", "lat": 14.08, "lon": -60.95},
            "departure": iso(int(NOW + departure_h * HOUR)),
            "arrived_at": None,
            "planned_route": [[28.13, -15.43], [20.5, -28.0], [14.08, -60.95]],
        }
        body.update(overrides)
        res = self.client.put("/api/voyage/admin/settings", json=body, headers=self.admin)
        assert res.status_code == 200, res.text

    def make_key(self, name: str = "Adrian", kind: str = "crew") -> dict:
        res = self.client.post(
            "/api/voyage/admin/keys", json={"name": name, "kind": kind}, headers=self.admin
        )
        assert res.status_code == 200, res.text
        return res.json()

    def fix(self, key: str, lat: float, lon: float, ts: int, **extra):
        payload = {"_type": "location", "lat": lat, "lon": lon, "tst": ts, "tid": "ap", **extra}
        return self.client.post("/api/voyage/track", json=payload, headers=bearer(key))

    def public(self) -> dict:
        res = self.client.get("/api/voyage")
        assert res.status_code == 200, res.text
        return res.json()


def bearer(key: str) -> dict:
    return {"Authorization": f"Bearer {key}"}


def make_app(db) -> FastAPI:
    app = FastAPI()
    api = APIRouter(prefix="/api")
    api.include_router(voyage_routes.router)
    app.include_router(api)
    app.dependency_overrides[voyage_routes.get_db] = lambda: db
    return app


@pytest.fixture()
def ctx(monkeypatch):
    cleanup = None
    if REAL_MONGO_URL:
        name = f"voyage_test_{uuid.uuid4().hex[:10]}"
        sync_client = MongoClient(REAL_MONGO_URL)
        sync_client[name].voyage_settings.insert_one(
            {"_id": "admin", "password": voyage_core.hash_password(ADMIN_PASSWORD)}
        )
        motor_client = AsyncIOMotorClient(REAL_MONGO_URL)
        db = motor_client[name]
        stored_keys = lambda: list(sync_client[name].voyage_keys.find({}))  # noqa: E731

        def cleanup():
            motor_client.close()
            sync_client.drop_database(name)
            sync_client.close()
    else:
        db = AsyncMongoMockClient()["voyage_test"]
        asyncio.run(voyage_core.set_admin_password(db, ADMIN_PASSWORD))
        stored_keys = lambda: asyncio.run(db.voyage_keys.find({}).to_list(length=None))  # noqa: E731
    voyage_routes.reset_runtime_state()

    async def no_weather(lat, lon):
        return None

    monkeypatch.setattr(voyage_core, "fetch_weather", no_weather)

    async def no_sea(grid, layer="waves"):
        return None

    monkeypatch.setattr(voyage_core, "fetch_sea", no_sea)

    app = make_app(db)

    # One client for the whole test keeps a single event loop, which Motor needs.
    with TestClient(app) as client:
        context = Ctx(client, stored_keys)
        context.login()
        yield context
    if cleanup:
        cleanup()


# --------------------------------------------------------------------------- public page


def test_public_page_before_setup_reveals_nothing(ctx):
    data = ctx.public()
    assert data["status"] == "not_configured"
    assert data["voyage"] is None
    assert data["track"] == []
    assert data["entries"] == []


def test_public_page_shows_plan_before_departure(ctx):
    ctx.configure(departure_h=+72)
    data = ctx.public()
    assert data["status"] == "planned"
    assert data["voyage"]["origin"]["name"] == "Las Palmas"
    assert data["voyage"]["planned_route"][0] == [28.13, -15.43]
    assert data["track"] == []


def test_fixes_sent_before_departure_stay_private(ctx):
    ctx.configure(departure_h=+72)
    tracker = ctx.make_key("Phone", "tracker")["key"]
    assert ctx.fix(tracker, 45.0, 25.0, NOW - 60).status_code == 200

    assert ctx.public()["track"] == []

    state = ctx.client.get("/api/voyage/admin/state", headers=ctx.admin).json()
    assert state["positions"]["total"] == 1
    assert state["positions"]["public_total"] == 0
    assert state["positions"]["last"][0]["lat"] == 45.0


def test_track_is_public_after_departure_and_stops_at_arrival(ctx):
    ctx.configure(departure_h=-48)
    tracker = ctx.make_key("Phone", "tracker")["key"]
    ctx.fix(tracker, LAT, LON, NOW - 10 * HOUR)
    ctx.fix(tracker, LAT - 0.1, LON - 0.2, NOW - 8 * HOUR)
    ctx.fix(tracker, LAT - 0.2, LON - 0.4, NOW - 1 * HOUR)

    data = ctx.public()
    assert data["status"] == "under_way"
    assert [point[2] for point in data["track"]] == [NOW - 10 * HOUR, NOW - 8 * HOUR, NOW - 1 * HOUR]
    assert data["track"][0][:2] == [LAT, LON]

    ctx.configure(departure_h=-48, arrived_at=iso(NOW - 5 * HOUR))
    data = ctx.public()
    assert data["status"] == "arrived"
    assert len(data["track"]) == 2


# --------------------------------------------------------------------------- weather


def weather_after_refresh(ctx, monkeypatch, forecast=None):
    """Lets the weather service "answer", and returns (payload, the spots it was asked about).

    The forecast is fetched in the background, so the first visitor gets none and a
    later one gets it; this waits for that.
    """
    asked = []

    async def fake_weather(lat, lon):
        asked.append((lat, lon))
        return forecast or {"wind_kn": 14.0, "wind_dir_deg": 60.0, "air_c": 22.0}

    monkeypatch.setattr(voyage_core, "fetch_weather", fake_weather)
    data = ctx.public()
    for _ in range(40):
        if data["weather"] is not None:
            break
        time.sleep(0.05)
        data = ctx.public()
    return data, asked


def test_before_departure_the_weather_is_for_the_port_of_departure(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    data, asked = weather_after_refresh(ctx, monkeypatch)
    assert data["status"] == "planned"
    assert data["weather"] == {"wind_kn": 14.0, "wind_dir_deg": 60.0, "air_c": 22.0}
    assert asked == [(28.13, -15.43)]


def test_with_no_departure_date_the_weather_is_for_the_port_of_departure(ctx, monkeypatch):
    ctx.configure(departure=None)
    data, asked = weather_after_refresh(ctx, monkeypatch)
    assert data["status"] == "planned"
    assert data["weather"] is not None
    assert asked == [(28.13, -15.43)]


def test_under_way_the_weather_is_for_the_boat_not_the_port(ctx, monkeypatch):
    ctx.configure(departure_h=-48)
    tracker = ctx.make_key("Phone", "tracker")["key"]
    ctx.fix(tracker, LAT, LON, NOW - 2 * HOUR)
    data, asked = weather_after_refresh(ctx, monkeypatch)
    assert data["status"] == "under_way"
    assert data["weather"] is not None
    assert asked == [(LAT, LON)]


def test_under_way_without_a_position_there_is_no_weather(ctx, monkeypatch):
    # The port's weather would pass for the boat's: better none.
    ctx.configure(departure_h=-48)
    data, asked = weather_after_refresh(ctx, monkeypatch)
    assert data["status"] == "under_way"
    assert data["weather"] is None
    assert asked == []


def test_after_arrival_there_is_no_weather(ctx, monkeypatch):
    ctx.configure(departure_h=-48)
    tracker = ctx.make_key("Phone", "tracker")["key"]
    ctx.fix(tracker, LAT, LON, NOW - 8 * HOUR)  # a position there would be weather for
    ctx.configure(departure_h=-48, arrived_at=iso(NOW - 5 * HOUR))
    data, asked = weather_after_refresh(ctx, monkeypatch)
    assert data["status"] == "arrived"
    assert len(data["track"]) == 1
    assert data["weather"] is None
    assert asked == []


def test_before_departure_real_positions_never_reach_the_weather_service(ctx, monkeypatch):
    # The boat (or the crew, at home) is somewhere else before departure. Only the
    # port may be asked about, whatever has been sent in.
    ctx.configure(departure_h=+72)
    tracker = ctx.make_key("Phone", "tracker")["key"]
    crew = ctx.make_key("Adrian", "crew")["key"]
    assert ctx.fix(tracker, 45.0, 25.0, NOW - 60).status_code == 200
    body = entry_body(position={"lat": 45.01, "lon": 25.01, "accuracy": 5})
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(crew)).status_code == 200

    data, asked = weather_after_refresh(ctx, monkeypatch)
    assert data["status"] == "planned"
    assert data["weather"] is not None
    assert asked == [(28.13, -15.43)]
    assert data["track"] == []
    assert [entry["pos"] for entry in data["entries"]] == [None]


def test_a_forecast_too_old_to_call_current_is_not_shown(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    old, _ = weather_after_refresh(ctx, monkeypatch, {"wind_kn": 30.0})
    assert old["weather"] == {"wind_kn": 30.0}

    # Nobody looks at the page for three hours.
    for entry in voyage_routes._weather_cache.values():
        entry["checked"] -= 3 * HOUR
        entry["fetched"] -= 3 * HOUR
    voyage_routes._changed()

    shown = []

    async def later_weather(lat, lon):
        return {"wind_kn": 8.0}

    monkeypatch.setattr(voyage_core, "fetch_weather", later_weather)
    for _ in range(40):
        shown.append(ctx.public()["weather"])
        if shown[-1] is not None:
            break
        time.sleep(0.05)
    # The first visitor after the gap may get nothing, never the three-hour-old one.
    assert {"wind_kn": 30.0} not in shown
    assert shown[-1] == {"wind_kn": 8.0}


def test_a_failing_weather_service_is_asked_once_not_at_every_visit(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    calls = []

    async def broken_weather(lat, lon):
        calls.append((lat, lon))
        raise RuntimeError("the weather service is down")

    monkeypatch.setattr(voyage_core, "fetch_weather", broken_weather)
    for _ in range(6):
        voyage_routes._changed()  # each visit rebuilds the page
        assert ctx.public()["weather"] is None
        time.sleep(0.05)
    assert len(calls) == 1

    # ...and asked again once the retry period is over: remembered, not given up on.
    for entry in voyage_routes._weather_cache.values():
        entry["checked"] -= voyage_routes.WEATHER_RETRY_S + 1
    for _ in range(40):
        voyage_routes._changed()
        ctx.public()
        if len(calls) == 2:
            break
        time.sleep(0.05)
    assert len(calls) == 2


def test_a_forecast_survives_one_failed_refresh(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    good, _ = weather_after_refresh(ctx, monkeypatch, {"wind_kn": 12.0})
    assert good["weather"] == {"wind_kn": 12.0}

    # Forty minutes on, the refresh fails. The forecast is still under two hours old.
    for entry in voyage_routes._weather_cache.values():
        entry["checked"] -= 40 * 60
        entry["fetched"] -= 40 * 60
    voyage_routes._changed()

    failed = []

    async def broken_weather(lat, lon):
        failed.append((lat, lon))
        raise RuntimeError("the weather service is down")

    monkeypatch.setattr(voyage_core, "fetch_weather", broken_weather)
    for _ in range(40):
        assert ctx.public()["weather"] == {"wind_kn": 12.0}
        voyage_routes._changed()
        time.sleep(0.05)
        if failed:
            break
    assert len(failed) == 1

    # The outage goes on. A failed refresh must not make the forecast look newer
    # than it is: ninety minutes later it is over two hours old, and is gone.
    for entry in voyage_routes._weather_cache.values():
        entry["checked"] -= 90 * 60
        entry["fetched"] -= 90 * 60
    voyage_routes._changed()
    assert ctx.public()["weather"] is None


# --------------------------------------------------------------------------- admin


def test_admin_needs_the_password(ctx):
    assert ctx.client.get("/api/voyage/admin/state").status_code == 401
    assert (
        ctx.client.get("/api/voyage/admin/state", headers=bearer("made-up-token")).status_code
        == 401
    )
    res = ctx.client.post("/api/voyage/admin/login", json={"password": "wrong"})
    assert res.status_code == 401


def test_admin_login_locks_one_connection_but_not_everyone(ctx):
    # As the request arrives in production: visitor, then the proxy in front.
    attacker = {"X-Forwarded-For": "203.0.113.9, 10.0.0.2"}
    owner = {"X-Forwarded-For": "198.51.100.7, 10.0.0.2"}
    login = lambda password, headers: ctx.client.post(  # noqa: E731
        "/api/voyage/admin/login", json={"password": password}, headers=headers
    )
    for _ in range(voyage_routes.ADMIN_TRIES_PER_CLIENT):
        assert login("wrong", attacker).status_code == 401
    # That connection is now refused, even with the right password...
    assert login(ADMIN_PASSWORD, attacker).status_code == 429
    # ...and spoofing the header's first entry does not get around it...
    spoofed = {"X-Forwarded-For": "1.2.3.4, 203.0.113.9, 10.0.0.2"}
    assert login(ADMIN_PASSWORD, spoofed).status_code == 429
    # ...but nobody else is locked out by it.
    assert login(ADMIN_PASSWORD, owner).status_code == 200


def test_a_burst_of_wrong_passwords_cannot_slip_past_the_limit(monkeypatch):
    db = AsyncMongoMockClient()["voyage_burst"]
    asyncio.run(voyage_core.set_admin_password(db, ADMIN_PASSWORD))
    voyage_routes.reset_runtime_state()

    checks = 0
    real_verify = voyage_core.verify_password

    def counting_verify(password, record):
        nonlocal checks
        checks += 1
        return real_verify(password, record)

    monkeypatch.setattr(voyage_core, "verify_password", counting_verify)

    async def burst():
        transport = httpx.ASGITransport(app=make_app(db))
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            wrong = await asyncio.gather(
                *[
                    client.post("/api/voyage/admin/login", json={"password": "wrong"})
                    for _ in range(80)
                ]
            )
            return [response.status_code for response in wrong]

    codes = asyncio.run(burst())
    voyage_routes.reset_runtime_state()
    # Only the allowed number of tries ever reached the password check.
    assert checks == voyage_routes.ADMIN_TRIES_PER_CLIENT
    assert codes.count(401) == voyage_routes.ADMIN_TRIES_PER_CLIENT
    assert codes.count(429) == 80 - voyage_routes.ADMIN_TRIES_PER_CLIENT


def test_public_page_is_built_once_for_a_crowd(monkeypatch):
    db = AsyncMongoMockClient()["voyage_crowd"]
    voyage_routes.reset_runtime_state()

    builds = 0
    real_build = voyage_routes._build_public

    async def counting_build(database):
        nonlocal builds
        builds += 1
        await asyncio.sleep(0.05)
        return await real_build(database)

    monkeypatch.setattr(voyage_routes, "_build_public", counting_build)

    async def crowd():
        transport = httpx.ASGITransport(app=make_app(db))
        async with httpx.AsyncClient(transport=transport, base_url="http://test") as client:
            responses = await asyncio.gather(*[client.get("/api/voyage") for _ in range(100)])
            return {response.status_code for response in responses}

    assert asyncio.run(crowd()) == {200}
    voyage_routes.reset_runtime_state()
    assert builds == 1


def test_signing_in_correctly_does_not_use_up_tries(ctx):
    for _ in range(voyage_routes.ADMIN_TRIES_PER_CLIENT + 3):
        res = ctx.client.post("/api/voyage/admin/login", json={"password": ADMIN_PASSWORD})
        assert res.status_code == 200


def test_oversized_json_is_refused_before_it_is_parsed(ctx):
    huge = b"[" + b"[]," * 40_000 + b"[]]"
    for path in ("/api/voyage/entries", "/api/voyage/positions", "/api/voyage/admin/login"):
        res = ctx.client.post(path, content=huge, headers={"Content-Type": "application/json"})
        assert res.status_code == 413, path


def test_admin_logout_ends_the_session(ctx):
    assert ctx.client.post("/api/voyage/admin/logout", headers=ctx.admin).status_code == 200
    assert ctx.client.get("/api/voyage/admin/state", headers=ctx.admin).status_code == 401


def test_settings_are_validated(ctx):
    bad = {
        "eyebrow": "",
        "boat_name": "",
        "origin": {"name": "A", "lat": 128.0, "lon": 0},
        "destination": {"name": "B", "lat": 0, "lon": 0},
        "departure": None,
        "arrived_at": None,
        "planned_route": [],
    }
    res = ctx.client.put("/api/voyage/admin/settings", json=bad, headers=ctx.admin)
    assert res.status_code == 422

    bad["origin"]["lat"] = 28.0
    bad["departure"] = "next tuesday"
    res = ctx.client.put("/api/voyage/admin/settings", json=bad, headers=ctx.admin)
    assert res.status_code == 422


# --------------------------------------------------------------------------- sea forecast

# The route the tests save: Las Palmas to Saint Lucia by way of 20.5 N, 28 W.
ROUTE = [[28.13, -15.43], [20.5, -28.0], [14.08, -60.95]]


def sea_answers(monkeypatch, fail=False, takes=0.0, layers=None):
    """Lets the weather service "answer". Returns the list of grids it was asked for.

    `layers`, if given, is filled with which forecast each request was for.
    """
    asked = []

    async def fake_sea(grid, layer="waves"):
        asked.append(grid)
        if layers is not None:
            layers.append(layer)
        if takes:
            await asyncio.sleep(takes)
        if fail:
            return None
        cells = grid["rows"] * grid["cols"]
        return {
            "times": ["2026-11-16T18:00:00Z", "2026-11-17T00:00:00Z"],
            # The first point is land.
            "value": [[None] + [12] * (cells - 1), [None] + [15] * (cells - 1)],
            "direction": [[None] + [270] * (cells - 1)] * 2,
            "extra": [[None] + [8] * (cells - 1)] * 2,
        }

    monkeypatch.setattr(voyage_core, "fetch_sea", fake_sea)
    return asked


def age_the_sea_forecast(seconds: float) -> None:
    """As if `seconds` had passed since everything the server remembers of the forecast."""
    for state in voyage_routes._sea.values():
        for moment in ("checked", "fetched"):
            if state[moment] is not None:
                state[moment] -= seconds
    starts = voyage_routes._sea_starts
    starts["recent"] = [begun - seconds for begun in starts["recent"]]


def restart_the_server() -> None:
    """What a restart leaves: the database, and nothing in memory."""
    voyage_routes.reset_runtime_state()


def test_the_sea_grid_covers_the_ocean_around_the_planned_route():
    grid = voyage_core.sea_grid(ROUTE)
    north = grid["south"] + (grid["rows"] - 1) * grid["step"]
    east = grid["west"] + (grid["cols"] - 1) * grid["step"]

    assert grid["step"] == 2.0
    # A wide margin all round: weather arrives from well outside the route.
    assert grid["south"] <= 14.08 - 6 and north >= 28.13 + 10
    assert grid["west"] <= -60.95 - 8 and east >= -15.43 + 8
    # But not half the globe.
    assert grid["south"] >= 0 and north <= 45 and grid["west"] >= -75 and east <= 0
    assert grid["rows"] * grid["cols"] <= voyage_core.SEA_MAX_POINTS


def test_the_sea_grid_gets_coarser_rather_than_larger_for_a_long_route():
    grid = voyage_core.sea_grid([[50.0, -5.0], [-34.0, 18.0], [-33.0, 151.0]])
    assert grid["step"] > 2.0
    assert grid["rows"] * grid["cols"] <= voyage_core.SEA_MAX_POINTS
    assert grid["south"] <= -34 and grid["south"] + (grid["rows"] - 1) * grid["step"] >= 50


def test_there_is_no_sea_grid_without_a_route_or_across_the_date_line():
    assert voyage_core.sea_grid([]) is None
    assert voyage_core.sea_grid([[10.0, 20.0]]) is None
    assert voyage_core.sea_grid([[-17.0, 178.0], [-14.0, -171.0]]) is None


def test_the_sea_grid_stops_short_of_the_poles_and_of_the_date_line():
    far_north = voyage_core.sea_grid([[70.0, 10.0], [76.0, 20.0]])
    assert far_north["south"] + (far_north["rows"] - 1) * far_north["step"] == 80.0

    far_east = voyage_core.sea_grid([[-18.0, 170.0], [-20.0, 178.0]])
    assert far_east["west"] + (far_east["cols"] - 1) * far_east["step"] == 180.0
    far_west = voyage_core.sea_grid([[-18.0, -170.0], [-20.0, -178.0]])
    assert far_west["west"] == -180.0

    # Beyond where the box is cut off there is nothing left to ask about.
    assert voyage_core.sea_grid([[89.0, 0.0], [89.5, 5.0]]) is None


def test_fetch_sea_asks_for_every_grid_point_in_small_batches(monkeypatch):
    grid = {"south": 10.0, "west": -30.0, "step": 2.0, "rows": 3, "cols": 4}
    monkeypatch.setattr(voyage_core, "SEA_CHUNK", 5)
    requests = []

    async def fake_marine(client, url, params):
        assert url == voyage_core._MARINE_URL
        lats = [float(v) for v in params["latitude"].split(",")]
        lons = [float(v) for v in params["longitude"].split(",")]
        requests.append(list(zip(lats, lons)))
        return [
            {
                "hourly": {
                    "time": ["2026-11-16T18:00", "2026-11-17T00:00"],
                    # Land where the longitude is -30; elsewhere the latitude tells points apart.
                    "wave_height": [None, None] if lon == -30 else [lat / 10, 1.26],
                    "wave_direction": [None, None] if lon == -30 else [359.6, 271.2],
                    "wave_period": [None, None] if lon == -30 else [7.4, 8.5],
                }
            }
            for lat, lon in zip(lats, lons)
        ]

    asked_for = []

    clients = set()

    async def noting(client, url, params):
        clients.add(id(client))
        asked_for.append({key: value for key, value in params.items() if "itude" not in key})
        return await fake_marine(client, url, params)

    monkeypatch.setattr(voyage_core, "_forecast_json", noting)
    # 19:40 UTC on 16 November 2026.
    sea = asyncio.run(voyage_core.fetch_sea(grid, now=1794858000))

    # What is asked for, and for which hours: the same in every batch, from the
    # six-hour mark just passed to a week on.
    assert asked_for == [
        {
            "hourly": "wave_height,wave_direction,wave_period",
            "start_hour": "2026-11-16T18:00",
            "end_hour": "2026-11-23T12:00",
            "temporal_resolution": "hourly_6",
        }
    ] * 3

    # Twelve points, south-west first, row by row, at most five to a request,
    # all over one connection.
    assert [len(batch) for batch in requests] == [5, 5, 2]
    assert len(clients) == 1
    asked = [point for batch in requests for point in batch]
    assert asked[0] == (10.0, -30.0) and asked[1] == (10.0, -28.0) and asked[4] == (12.0, -30.0)
    assert asked[-1] == (14.0, -24.0)

    assert sea["times"] == ["2026-11-16T18:00:00Z", "2026-11-17T00:00:00Z"]
    # Heights in tenths of a metre, directions and periods in whole degrees and seconds.
    assert sea["value"][0][:5] == [None, 10, 10, 10, None]
    assert sea["value"][0][5] == 12 and sea["value"][1][5] == 13
    assert sea["direction"][0][1] == 0 and sea["direction"][1][1] == 271
    assert sea["extra"][0][1] == 7 and sea["extra"][1][1] == 8
    # Land has nothing at all, not a direction without a height.
    assert sea["direction"][0][0] is None and sea["extra"][0][0] is None


def test_fetch_sea_asks_the_weather_service_for_wind_in_knots(monkeypatch):
    grid = {"south": 10.0, "west": -30.0, "step": 2.0, "rows": 2, "cols": 2}
    calls = []

    async def fake_forecast(client, url, params):
        calls.append((url, {key: value for key, value in params.items() if "itude" not in key}))
        return [
            {
                "hourly": {
                    "time": ["2026-11-16T18:00"],
                    "wind_speed_10m": [16.9],
                    "wind_direction_10m": [85],
                    "wind_gusts_10m": [22.4],
                }
            }
        ] * 4

    monkeypatch.setattr(voyage_core, "_forecast_json", fake_forecast)
    wind = asyncio.run(voyage_core.fetch_sea(grid, "wind", now=1794858000))

    assert calls == [
        (
            voyage_core._FORECAST_URL,
            {
                "hourly": "wind_speed_10m,wind_direction_10m,wind_gusts_10m",
                "start_hour": "2026-11-16T18:00",
                "end_hour": "2026-11-23T12:00",
                "temporal_resolution": "hourly_6",
                "wind_speed_unit": "kn",
            },
        )
    ]
    # Whole knots, as they came.
    assert wind["value"] == [[17] * 4] and wind["direction"] == [[85] * 4] and wind["extra"] == [[22] * 4]


def test_fetch_sea_gives_up_at_the_first_batch_that_fails(monkeypatch):
    grid = {"south": 10.0, "west": -30.0, "step": 2.0, "rows": 3, "cols": 4}
    monkeypatch.setattr(voyage_core, "SEA_CHUNK", 5)
    requests = []

    async def failing_marine(client, url, params):
        requests.append(params)
        raise RuntimeError("429")

    monkeypatch.setattr(voyage_core, "_forecast_json", failing_marine)
    assert asyncio.run(voyage_core.fetch_sea(grid)) is None
    # The other batches are not sent: each point asked for counts against the daily allowance.
    assert len(requests) == 1


def test_fetch_sea_takes_the_bare_answer_the_service_gives_for_a_single_place(monkeypatch):
    grid = {"south": 10.0, "west": -30.0, "step": 2.0, "rows": 3, "cols": 2}
    monkeypatch.setattr(voyage_core, "SEA_CHUNK", 5)

    async def fake_marine(client, url, params):
        places = params["latitude"].split(",")
        one = {"hourly": {"time": ["2026-11-16T18:00"], "wave_height": [2.0], "wave_direction": [45], "wave_period": [9]}}
        # Asked about one place, the service answers with that place, not a list of one.
        return one if len(places) == 1 else [one] * len(places)

    monkeypatch.setattr(voyage_core, "_forecast_json", fake_marine)
    sea = asyncio.run(voyage_core.fetch_sea(grid))
    assert sea["value"] == [[20] * 6]
    assert sea["direction"] == [[45] * 6]


def test_fetch_sea_refuses_an_answer_that_does_not_match_the_request(monkeypatch):
    grid = {"south": 10.0, "west": -30.0, "step": 2.0, "rows": 1, "cols": 2}

    async def short_marine(client, url, params):
        return [{"hourly": {"time": ["2026-11-16T18:00"], "wave_height": [1.0]}}]

    monkeypatch.setattr(voyage_core, "_forecast_json", short_marine)
    assert asyncio.run(voyage_core.fetch_sea(grid)) is None


def test_the_sea_forecast_is_for_the_planned_area(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch)

    res = ctx.client.get("/api/voyage/sea")
    assert res.status_code == 200, res.text
    sea = res.json()
    grid = voyage_core.sea_grid(ROUTE)
    assert asked == [grid]
    assert {key: sea[key] for key in grid} == grid
    assert sea["layer"] == "waves" and sea["scale"] == 10
    assert sea["times"] == ["2026-11-16T18:00:00Z", "2026-11-17T00:00:00Z"]
    assert sea["value"][0][:2] == [None, 12] and sea["value"][1][1] == 15
    assert len(sea["direction"][0]) == grid["rows"] * grid["cols"]
    assert sea["fetched"].endswith("Z")
    assert "max-age" in res.headers["cache-control"]


def test_the_sea_forecast_never_follows_the_boat(ctx, monkeypatch):
    # Under way and far off the planned route: the area asked about is still the plan's.
    ctx.configure(departure_h=-48)
    tracker = ctx.make_key("Phone", "tracker")["key"]
    ctx.fix(tracker, 44.0, -30.0, NOW - 2 * HOUR)
    asked = sea_answers(monkeypatch)

    assert ctx.client.get("/api/voyage/sea").status_code == 200
    assert asked == [voyage_core.sea_grid(ROUTE)]


def test_before_departure_the_sea_forecast_knows_nothing_of_where_the_boat_is(ctx, monkeypatch):
    # Still in port, with positions already arriving from the tracker and an entry
    # carrying the phone's own GPS, all of it far from the planned route.
    ctx.configure(departure_h=+72)
    tracker = ctx.make_key("Phone", "tracker")["key"]
    crew = ctx.make_key("Adrian")["key"]
    ctx.fix(tracker, 52.0, 4.0, NOW - HOUR)
    res = ctx.client.post(
        "/api/voyage/entries",
        json={
            "id": uuid.uuid4().hex,
            "written_at": iso(NOW - HOUR),
            "title": "Packing",
            "body": "",
            "position": {"lat": 52.0, "lon": 4.0, "accuracy": 10},
            "photo_ids": [],
        },
        headers=bearer(crew),
    )
    assert res.status_code == 200, res.text
    asked = sea_answers(monkeypatch)

    sea = ctx.client.get("/api/voyage/sea").json()
    grid = voyage_core.sea_grid(ROUTE)
    assert asked == [grid]
    assert {key: sea[key] for key in grid} == grid


def test_the_public_page_is_told_whether_there_is_a_sea_forecast(ctx):
    assert ctx.public()["sea"] is False

    ctx.configure(departure_h=+72)
    assert ctx.public()["sea"] is True
    ctx.configure(departure_h=-48)
    assert ctx.public()["sea"] is True

    # A route across the date line has none, and neither has a voyage that is over.
    ctx.configure(departure_h=-48, planned_route=[[-17.0, 178.0], [-14.0, -171.0]])
    assert ctx.public()["sea"] is False
    ctx.configure(departure_h=-96, arrived_at=iso(NOW - HOUR))
    assert ctx.public()["sea"] is False


def test_no_sea_forecast_before_a_voyage_is_saved_or_after_arrival(ctx, monkeypatch):
    asked = sea_answers(monkeypatch)
    assert ctx.client.get("/api/voyage/sea").status_code == 404

    ctx.configure(departure_h=-96, arrived_at=iso(NOW - HOUR))
    assert ctx.client.get("/api/voyage/sea").status_code == 404
    assert asked == []


def test_the_sea_forecast_is_fetched_once_for_everyone(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch)

    first = ctx.client.get("/api/voyage/sea")
    second = ctx.client.get("/api/voyage/sea")
    assert first.status_code == second.status_code == 200
    assert first.content == second.content
    assert len(asked) == 1


def test_an_old_sea_forecast_is_served_while_a_new_one_is_fetched(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch)
    ctx.client.get("/api/voyage/sea")

    age_the_sea_forecast(voyage_routes.SEA_TTL_S + 60)
    res = ctx.client.get("/api/voyage/sea")
    # Nobody waits for the service: this visitor gets the one in hand.
    assert res.status_code == 200
    for _ in range(40):
        if len(asked) == 2:
            break
        time.sleep(0.05)
    assert len(asked) == 2
    # And it is not fetched a third time straight after.
    ctx.client.get("/api/voyage/sea")
    time.sleep(0.1)
    assert len(asked) == 2


def test_visitors_arriving_during_a_refresh_do_not_start_another(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    sea_answers(monkeypatch)
    ctx.client.get("/api/voyage/sea")

    slow = sea_answers(monkeypatch, takes=0.3)
    age_the_sea_forecast(voyage_routes.SEA_TTL_S + 60)
    for _ in range(4):
        assert ctx.client.get("/api/voyage/sea").status_code == 200
    time.sleep(0.5)
    assert len(slow) == 1


def test_a_failing_marine_service_is_not_asked_at_every_visit(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch, fail=True)

    for _ in range(3):
        assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert len(asked) == 1

    # Asked again after the wait, and after a second failure the wait is longer.
    age_the_sea_forecast(voyage_routes.SEA_RETRY_S + 1)
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert len(asked) == 2
    age_the_sea_forecast(voyage_routes.SEA_RETRY_S + 1)
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert len(asked) == 2
    age_the_sea_forecast(voyage_routes.SEA_RETRY_S + 1)
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert len(asked) == 3


def test_a_sea_forecast_survives_a_failed_refresh_but_not_for_ever(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    sea_answers(monkeypatch)
    good = ctx.client.get("/api/voyage/sea")
    assert good.status_code == 200

    failed = sea_answers(monkeypatch, fail=True)
    age_the_sea_forecast(voyage_routes.SEA_TTL_S + 60)
    assert ctx.client.get("/api/voyage/sea").content == good.content
    for _ in range(40):
        if failed:
            break
        time.sleep(0.05)
    assert len(failed) == 1
    time.sleep(0.1)
    # Still the old one, with its own date on it.
    assert ctx.client.get("/api/voyage/sea").content == good.content

    # A day on and still failing: an old forecast would be shown as the sea ahead.
    age_the_sea_forecast(voyage_routes.SEA_MAX_AGE_S)
    assert ctx.client.get("/api/voyage/sea").status_code == 503


FAR_ROUTE = [[36.0, -6.0], [38.5, -28.6], [32.3, -64.8]]


def test_a_new_route_gets_a_sea_forecast_of_its_own_but_not_within_two_minutes(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch)
    ctx.client.get("/api/voyage/sea")

    # The route is corrected straight away. The first forecast is not served for
    # it, and a second fetch does not begin on the heels of the first: together
    # they would pass what the service allows in a minute.
    ctx.configure(departure_h=+72, planned_route=FAR_ROUTE)
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert len(asked) == 1

    age_the_sea_forecast(voyage_routes.SEA_MIN_GAP_S)
    sea = ctx.client.get("/api/voyage/sea").json()
    assert asked == [voyage_core.sea_grid(ROUTE), voyage_core.sea_grid(FAR_ROUTE)]
    assert sea["south"] == voyage_core.sea_grid(FAR_ROUTE)["south"]


def test_a_forecast_that_arrives_after_the_route_changed_is_thrown_away(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    sea_answers(monkeypatch)
    ctx.client.get("/api/voyage/sea")

    # A refresh is on its way when the route is changed.
    slow = sea_answers(monkeypatch, takes=0.3)
    age_the_sea_forecast(voyage_routes.SEA_TTL_S + 60)
    assert ctx.client.get("/api/voyage/sea").status_code == 200
    ctx.configure(departure_h=+72, planned_route=FAR_ROUTE)
    assert ctx.client.get("/api/voyage/sea").status_code == 503

    time.sleep(0.6)
    assert slow == [voyage_core.sea_grid(ROUTE)]
    # What came back was for the old route's area: not for this one.
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert voyage_routes._sea["waves"]["body"] is None


def test_a_restart_does_not_cost_a_fetch(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch)
    before = ctx.client.get("/api/voyage/sea")

    restart_the_server()
    after = ctx.client.get("/api/voyage/sea")
    assert after.status_code == 200
    assert after.content == before.content
    assert len(asked) == 1


def test_the_wait_after_a_failure_outlasts_a_restart(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch, fail=True)
    assert ctx.client.get("/api/voyage/sea").status_code == 503

    for _ in range(3):
        restart_the_server()
        assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert len(asked) == 1


def test_a_restart_just_after_a_fetch_for_another_route_still_waits(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch)
    ctx.client.get("/api/voyage/sea")

    ctx.configure(departure_h=+72, planned_route=FAR_ROUTE)
    restart_the_server()
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert len(asked) == 1


def test_many_first_visitors_share_one_fetch(monkeypatch):
    voyage_routes.reset_runtime_state()
    asked = sea_answers(monkeypatch, takes=0.05)
    grid = voyage_core.sea_grid(ROUTE)

    async def five_at_once():
        db = AsyncMongoMockClient()["voyage_sea_test"]
        return await asyncio.gather(*[voyage_routes._sea_body(db, "waves", grid) for _ in range(5)])

    bodies = asyncio.run(five_at_once())
    assert len(asked) == 1
    assert bodies[0] is not None and all(body == bodies[0] for body in bodies)
    voyage_routes.reset_runtime_state()


def test_the_wind_is_a_forecast_of_its_own_over_the_same_area(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    layers = []
    asked = sea_answers(monkeypatch, layers=layers)

    res = ctx.client.get("/api/voyage/sea", params={"layer": "wind"})
    assert res.status_code == 200, res.text
    wind = res.json()
    assert wind["layer"] == "wind" and wind["scale"] == 1
    assert asked == [voyage_core.sea_grid(ROUTE)] and layers == ["wind"]

    assert ctx.client.get("/api/voyage/sea", params={"layer": "tides"}).status_code == 404
    assert len(asked) == 1


def test_waves_and_wind_are_not_fetched_in_the_same_two_minutes(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    layers = []
    asked = sea_answers(monkeypatch, layers=layers)
    assert ctx.client.get("/api/voyage/sea").status_code == 200

    # Together the two would pass what the service allows in a minute. The page
    # is told when to ask again, and this is not held against the service.
    res = ctx.client.get("/api/voyage/sea", params={"layer": "wind"})
    assert res.status_code == 503
    # When to come back: when the two minutes are up, give or take the test's own time.
    assert voyage_routes.SEA_MIN_GAP_S - 5 <= res.json()["retry_in"] <= voyage_routes.SEA_MIN_GAP_S + 2
    assert layers == ["waves"]

    age_the_sea_forecast(voyage_routes.SEA_MIN_GAP_S)
    assert ctx.client.get("/api/voyage/sea", params={"layer": "wind"}).status_code == 200
    assert layers == ["waves", "wind"]
    # The waves are still the ones fetched before.
    assert ctx.client.get("/api/voyage/sea").json()["layer"] == "waves"
    assert len(asked) == 2


def test_a_failed_fetch_does_not_ask_the_page_to_come_back_soon(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    sea_answers(monkeypatch, fail=True)
    res = ctx.client.get("/api/voyage/sea")
    assert res.status_code == 503
    assert "retry_in" not in res.json()


def test_wind_asked_for_after_a_restart_still_waits_its_turn(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    layers = []
    sea_answers(monkeypatch, layers=layers)
    assert ctx.client.get("/api/voyage/sea").status_code == 200

    restart_the_server()
    res = ctx.client.get("/api/voyage/sea", params={"layer": "wind"})
    assert res.status_code == 503 and res.json()["retry_in"] > 100
    assert layers == ["waves"]


def test_a_restart_in_the_middle_of_a_fetch_is_not_followed_by_another_fetch(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = []

    async def cut_short(grid, layer="waves"):
        asked.append(layer)
        # The process is restarted while the weather service is answering.
        restart_the_server()
        raise RuntimeError("restarted")

    monkeypatch.setattr(voyage_core, "fetch_sea", cut_short)
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    # That it had begun was written down before anything was asked.
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert ctx.client.get("/api/voyage/sea", params={"layer": "wind"}).status_code == 503
    assert asked == ["waves"]


def test_two_visitors_in_the_same_instant_start_one_refresh(monkeypatch):
    voyage_routes.reset_runtime_state()
    asked = sea_answers(monkeypatch, takes=0.05)
    grid = voyage_core.sea_grid(ROUTE)

    async def at_once():
        db = AsyncMongoMockClient()["voyage_sea_test"]
        await voyage_routes._sea_body(db, "waves", grid)
        age_the_sea_forecast(voyage_routes.SEA_TTL_S + 60)
        bodies = await asyncio.gather(*[voyage_routes._sea_body(db, "waves", grid) for _ in range(4)])
        await asyncio.sleep(0.2)
        return bodies

    bodies = asyncio.run(at_once())
    # Everyone got the one in hand, and one refresh was started for all of them.
    assert all(body is not None for body in bodies)
    assert len(asked) == 2
    voyage_routes.reset_runtime_state()


def test_asking_for_the_other_forecast_does_not_wait_for_a_fetch_in_progress(monkeypatch):
    voyage_routes.reset_runtime_state()
    sea_answers(monkeypatch, takes=0.4)
    grid = voyage_core.sea_grid(ROUTE)

    async def both():
        db = AsyncMongoMockClient()["voyage_sea_test"]
        waves = asyncio.create_task(voyage_routes._sea_body(db, "waves", grid))
        await asyncio.sleep(0.05)
        began = time.monotonic()
        wind = await voyage_routes._sea_body(db, "wind", grid)
        waited = time.monotonic() - began
        return await waves, wind, waited

    waves, wind, waited = asyncio.run(both())
    assert waves is not None and wind is None
    # Told at once that it is not its turn, not after the waves have arrived.
    assert waited < 0.2
    voyage_routes.reset_runtime_state()


class _BrokenSea:
    """The forecasts' collection of a database that is not answering."""

    def __init__(self, reads=True, writes=True):
        self.reads, self.writes = reads, writes

    def find(self, *args, **kwargs):
        if not self.reads:
            raise RuntimeError("the database is not answering")
        return self._nothing()

    class _nothing:
        async def to_list(self, length=None):
            return []

    async def update_one(self, *args, **kwargs):
        if not self.writes:
            raise RuntimeError("the database is not answering")


def test_nothing_is_fetched_while_the_database_cannot_say_what_was_fetched_before(monkeypatch):
    voyage_routes.reset_runtime_state()
    asked = sea_answers(monkeypatch)
    grid = voyage_core.sea_grid(ROUTE)

    class Db:
        voyage_sea = _BrokenSea(reads=False)

    assert asyncio.run(voyage_routes._sea_body(Db(), "waves", grid)) is None
    assert asked == []
    voyage_routes.reset_runtime_state()


def test_nothing_is_fetched_when_the_fetch_cannot_be_written_down_first(monkeypatch):
    voyage_routes.reset_runtime_state()
    asked = sea_answers(monkeypatch)
    grid = voyage_core.sea_grid(ROUTE)

    class Db:
        voyage_sea = _BrokenSea(writes=False)

    assert asyncio.run(voyage_routes._sea_body(Db(), "waves", grid)) is None
    assert asked == []
    # And it is not held against the next try, once the database is back.
    assert voyage_routes._sea_wait() == 0
    voyage_routes.reset_runtime_state()


@pytest.mark.parametrize(
    "record",
    [
        {"_id": "starts", "recent": "yesterday"},
        {"_id": "starts", "recent": ["soon"]},
        {"_id": "waves", "key": 5, "checked": 1.0},
        {"_id": "waves", "key": "KEY", "checked": "noon", "fetched": None, "body": b"{}"},
        {"_id": "waves", "key": "KEY", "checked": 1.0, "fetched": 1.0, "failures": "many"},
    ],
)
def test_a_stored_record_that_makes_no_sense_does_not_break_the_forecast(monkeypatch, record):
    voyage_routes.reset_runtime_state()
    asked = sea_answers(monkeypatch)
    grid = voyage_core.sea_grid(ROUTE)
    if record.get("key") == "KEY":
        record = {**record, "key": [grid[name] for name in ("south", "west", "step", "rows", "cols")]}

    async def run():
        db = AsyncMongoMockClient()["voyage_sea_test"]
        await db.voyage_sea.insert_one(record)
        first = await voyage_routes._sea_body(db, "waves", grid)
        age_the_sea_forecast(voyage_routes.SEA_MIN_GAP_S)
        return first, await voyage_routes._sea_body(db, "waves", grid)

    first, later = asyncio.run(run())
    # No error, and a forecast at the latest once two minutes have passed.
    assert later is not None
    assert len(asked) == 1
    if record["_id"] == "starts":
        # What the record said is lost, so the first request was made to wait.
        assert first is None
    voyage_routes.reset_runtime_state()


def test_no_more_than_so_many_fetches_in_an_hour_or_a_day(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch)
    now = time.time()

    # The route has been changed again and again: eight fetches in the last hour.
    voyage_routes._sea_starts["recent"] = [
        now - 300 * count for count in range(voyage_routes.SEA_MAX_PER_HOUR, 0, -1)
    ]
    res = ctx.client.get("/api/voyage/sea")
    assert res.status_code == 503
    # Not a matter of two minutes this time: the oldest of them has to be an hour old.
    assert res.json()["retry_in"] > 15 * 60
    assert asked == []

    age_the_sea_forecast(3600)
    assert ctx.client.get("/api/voyage/sea").status_code == 200
    assert len(asked) == 1

    # And over a day: fourteen, well apart, and a fifteenth has to wait.
    restart_the_server()
    ctx.login()
    voyage_routes._sea_starts["recent"] = [
        now - 5400 * count for count in range(voyage_routes.SEA_MAX_PER_DAY, 0, -1)
    ]
    ctx.configure(departure_h=+72, planned_route=FAR_ROUTE)
    res = ctx.client.get("/api/voyage/sea")
    assert res.status_code == 503 and res.json()["retry_in"] > 3600
    assert len(asked) == 1


def test_a_forecast_about_to_be_replaced_is_not_kept_long_by_browsers(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    sea_answers(monkeypatch, takes=0.2)
    fresh = ctx.client.get("/api/voyage/sea")
    assert fresh.headers["cache-control"] == "public, max-age=900"

    age_the_sea_forecast(voyage_routes.SEA_TTL_S + 60)
    stale = ctx.client.get("/api/voyage/sea")
    assert stale.status_code == 200
    assert stale.headers["cache-control"] == "public, max-age=60"
    time.sleep(0.4)


def test_a_sea_fetch_that_takes_too_long_is_given_up(ctx, monkeypatch):
    ctx.configure(departure_h=+72)
    asked = sea_answers(monkeypatch, takes=0.5)
    monkeypatch.setattr(voyage_routes, "SEA_DEADLINE_S", 0.05)

    started = time.monotonic()
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert time.monotonic() - started < 0.4
    # It counts as a failure: the service is left alone for a while.
    assert ctx.client.get("/api/voyage/sea").status_code == 503
    assert len(asked) == 1


# --------------------------------------------------------------------------- Romanian names


def test_romanian_names_reach_the_public_page_and_the_admin_form(ctx):
    ctx.configure(
        eyebrow_ro="  Traversarea Atlanticului  ",
        origin={"name": "Las Palmas", "name_ro": "", "lat": 28.13, "lon": -15.43},
        destination={"name": "Caribbean", "name_ro": " Caraibe ", "lat": 14.08, "lon": -60.95},
    )

    public = ctx.client.get("/api/voyage").json()["voyage"]
    admin = ctx.client.get("/api/voyage/admin/state", headers=ctx.admin).json()["settings"]
    for voyage in (public, admin):
        assert voyage["eyebrow"] == "Atlantic crossing"
        assert voyage["eyebrow_ro"] == "Traversarea Atlanticului"
        assert voyage["destination"]["name"] == "Caribbean"
        assert voyage["destination"]["name_ro"] == "Caraibe"
        assert voyage["origin"]["name_ro"] == ""


def test_a_voyage_saved_without_romanian_names_has_none(ctx):
    # As an admin page loaded before these fields existed would send it.
    ctx.configure()

    voyage = ctx.client.get("/api/voyage").json()["voyage"]
    assert voyage["eyebrow_ro"] == ""
    assert voyage["origin"] == {"name": "Las Palmas", "name_ro": "", "lat": 28.13, "lon": -15.43}


def test_a_save_from_an_older_admin_page_keeps_the_romanian_names(ctx):
    ctx.configure(
        eyebrow_ro="Traversarea Atlanticului",
        origin={"name": "Las Palmas", "name_ro": "Las Palmas (Gran Canaria)", "lat": 28.13, "lon": -15.43},
        destination={"name": "Caribbean", "name_ro": "Caraibe", "lat": 14.08, "lon": -60.95},
    )

    # A tab left open since before these fields existed saves the arrival time: its
    # request names neither the Romanian heading nor the Romanian port names.
    ctx.configure(
        departure_h=-96,
        arrived_at=iso(NOW - HOUR),
        destination={"name": "Caribbean", "lat": 14.08, "lon": -60.95},
    )
    voyage = ctx.public()["voyage"]
    assert voyage["arrived_at"] is not None
    assert voyage["eyebrow_ro"] == "Traversarea Atlanticului"
    assert voyage["destination"]["name_ro"] == "Caraibe"


def test_an_older_admin_page_that_renames_a_port_drops_that_ports_romanian_name(ctx):
    ctx.configure(
        eyebrow_ro="Traversarea Atlanticului",
        origin={"name": "Las Palmas", "name_ro": "Las Palmas (Gran Canaria)", "lat": 28.13, "lon": -15.43},
        destination={"name": "Caribbean", "name_ro": "Caraibe", "lat": 14.08, "lon": -60.95},
    )

    # The Romanian name described the old one; shown beside "Martinique" it would be wrong.
    ctx.configure(
        eyebrow="Atlantic crossing 2026",
        origin={"name": "Las Palmas", "lat": 28.13, "lon": -15.43},
        destination={"name": "Martinique", "lat": 14.6, "lon": -61.07},
    )
    voyage = ctx.public()["voyage"]
    assert voyage["destination"] == {"name": "Martinique", "name_ro": "", "lat": 14.6, "lon": -61.07}
    assert voyage["origin"]["name_ro"] == "Las Palmas (Gran Canaria)"
    assert voyage["eyebrow_ro"] == ""


def test_a_stray_space_in_a_port_name_is_not_a_new_name(ctx):
    ctx.configure(destination={"name": "Caribbean", "name_ro": "Caraibe", "lat": 14.08, "lon": -60.95})
    ctx.configure(destination={"name": " Caribbean ", "lat": 14.08, "lon": -60.95})
    assert ctx.public()["voyage"]["destination"] == {
        "name": "Caribbean",
        "name_ro": "Caraibe",
        "lat": 14.08,
        "lon": -60.95,
    }


def test_a_port_name_of_spaces_is_refused(ctx):
    body = {
        "eyebrow": "",
        "boat_name": "",
        "origin": {"name": "   ", "lat": 0, "lon": 0},
        "destination": {"name": "B", "lat": 1, "lon": 1},
        "departure": None,
        "arrived_at": None,
        "planned_route": [],
    }
    res = ctx.client.put("/api/voyage/admin/settings", json=body, headers=ctx.admin)
    assert res.status_code == 422
    assert res.json()["detail"] == "A port needs a name"


def test_the_admin_page_can_clear_a_romanian_name(ctx):
    ctx.configure(
        eyebrow_ro="Traversarea Atlanticului",
        destination={"name": "Caribbean", "name_ro": "Caraibe", "lat": 14.08, "lon": -60.95},
    )
    ctx.configure(
        eyebrow_ro="",
        destination={"name": "Caribbean", "name_ro": "", "lat": 14.08, "lon": -60.95},
    )
    voyage = ctx.public()["voyage"]
    assert voyage["eyebrow_ro"] == ""
    assert voyage["destination"]["name_ro"] == ""


def test_a_voyage_stored_before_romanian_names_existed_is_still_published():
    stored = {
        "eyebrow": "Atlantic crossing",
        "origin": {"name": "Las Palmas", "lat": 28.13, "lon": -15.43},
        "destination": {"name": "Saint Lucia", "lat": 14.08, "lon": -60.95},
    }
    voyage = voyage_routes._public_settings(stored)
    assert voyage["eyebrow_ro"] == ""
    assert voyage["origin"]["name"] == "Las Palmas"


def test_romanian_names_are_no_longer_than_the_others(ctx):
    body = {
        "eyebrow": "",
        "boat_name": "",
        "origin": {"name": "A", "lat": 0, "lon": 0},
        "destination": {"name": "B", "name_ro": "x" * 61, "lat": 1, "lon": 1},
        "departure": None,
        "arrived_at": None,
        "planned_route": [],
    }
    res = ctx.client.put("/api/voyage/admin/settings", json=body, headers=ctx.admin)
    assert res.status_code == 422

    body["destination"]["name_ro"] = "x" * 60
    body["eyebrow_ro"] = "x" * 81
    res = ctx.client.put("/api/voyage/admin/settings", json=body, headers=ctx.admin)
    assert res.status_code == 422

    body["eyebrow_ro"] = "x" * 80
    res = ctx.client.put("/api/voyage/admin/settings", json=body, headers=ctx.admin)
    assert res.status_code == 200


# --------------------------------------------------------------------------- keys


def test_key_is_stored_only_as_a_hash(ctx):
    created = ctx.make_key()
    docs = ctx.stored_keys()
    assert len(docs) == 1
    assert created["key"] not in str(docs[0])
    assert len(created["key"]) >= 40

    state = ctx.client.get("/api/voyage/admin/state", headers=ctx.admin).json()
    assert "key" not in state["keys"][0]
    assert state["keys"][0]["name"] == "Adrian"


def test_crew_key_identifies_its_owner(ctx):
    key = ctx.make_key("Ioana")["key"]
    res = ctx.client.get("/api/voyage/me", headers=bearer(key))
    assert res.status_code == 200
    assert res.json()["name"] == "Ioana"
    assert res.json()["kind"] == "crew"


def test_missing_wrong_and_revoked_keys_are_refused(ctx):
    created = ctx.make_key()
    assert ctx.client.get("/api/voyage/me").status_code == 401
    assert ctx.client.get("/api/voyage/me", headers=bearer("x" * 43)).status_code == 401

    res = ctx.client.post(f"/api/voyage/admin/keys/{created['id']}/revoke", headers=ctx.admin)
    assert res.status_code == 200
    assert ctx.client.get("/api/voyage/me", headers=bearer(created["key"])).status_code == 401
    res = ctx.client.post(
        "/api/voyage/entries",
        json={"id": str(uuid.uuid4()), "written_at": iso(NOW), "title": "x", "body": "y"},
        headers=bearer(created["key"]),
    )
    assert res.status_code == 401


def test_tracker_key_can_only_send_positions(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    assert ctx.fix(tracker, LAT, LON, NOW - HOUR).status_code == 200

    res = ctx.client.post(
        "/api/voyage/entries",
        json={"id": str(uuid.uuid4()), "written_at": iso(NOW), "title": "x", "body": "y"},
        headers=bearer(tracker),
    )
    assert res.status_code == 403
    res = ctx.client.put(
        f"/api/voyage/photos/{uuid.uuid4()}",
        content=jpeg_bytes(100, 100),
        headers={**bearer(tracker), "Content-Type": "image/jpeg"},
    )
    assert res.status_code == 403


# --------------------------------------------------------------------------- positions


def test_tracker_app_format_and_basic_auth(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    basic = base64.b64encode(f"boat:{tracker}".encode()).decode()
    res = ctx.client.post(
        "/api/voyage/track",
        json={"_type": "location", "lat": LAT, "lon": LON, "tst": NOW - HOUR, "vel": 12, "acc": 8},
        headers={"Authorization": f"Basic {basic}"},
    )
    assert res.status_code == 200
    assert res.json() == []
    assert len(ctx.public()["track"]) == 1


def test_a_key_pasted_with_a_space_or_a_line_break_after_it_still_works(ctx):
    # Copied on a phone, a key easily arrives with something invisible after it.
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    fix = {"_type": "location", "lat": LAT, "lon": LON, "tst": NOW - HOUR}
    for pasted in (f"{tracker} ", f"{tracker}\n", f" {tracker}\t"):
        basic = base64.b64encode(f"boat:{pasted}".encode()).decode()
        res = ctx.client.post("/api/voyage/track", json=fix, headers={"Authorization": f"Basic {basic}"})
        assert res.status_code == 200, repr(pasted)
    res = ctx.client.post("/api/voyage/track", json=fix, headers={"X-Voyage-Key": f"{tracker} "})
    assert res.status_code == 200


def _no_part_of(secret: str, text: str) -> bool:
    """True when no run of six characters of `secret` appears in `text`."""
    return not any(secret[start : start + 6] in text for start in range(len(secret) - 5))


def test_a_refused_key_is_explained_in_the_log_without_the_key(ctx, caplog):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")
    fix = {"_type": "location", "lat": LAT, "lon": LON, "tst": NOW - HOUR}
    answers = []

    def refused(headers, path="/api/voyage/track") -> str:
        caplog.clear()
        with caplog.at_level("INFO", logger=voyage_routes.logger.name):
            res = ctx.client.post(path, json=fix, headers=headers)
        assert res.status_code == 401
        answers.append(res.json())
        return " ".join(record.getMessage() for record in caplog.records)

    # Nothing sent at all.
    assert "no key was sent" in refused({})

    # A user name with no password, as an app with the password field left empty
    # sends. The user name is not quoted: here it is the key, typed into the wrong field.
    real = tracker["key"]
    empty = base64.b64encode(f"{real}:".encode()).decode()
    line = refused({"Authorization": f"Basic {empty}"})
    assert "a user name was sent with no password" in line
    assert _no_part_of(real, line) and _no_part_of(empty, line)

    # A key that is not one of ours: its length is said, and no part of the key.
    wrong = voyage_core.new_key()
    basic = base64.b64encode(f"user:{wrong}".encode()).decode()
    line = refused({"Authorization": f"Basic {basic}"})
    assert f"{len(wrong)} characters" in line and "matches no link" in line
    assert _no_part_of(wrong, line) and _no_part_of(basic, line)
    assert _no_part_of(voyage_core.hash_key(wrong), line)

    # Something was sent that no key can be read from: said as such, and not quoted.
    # (A header with no scheme, one with a scheme of its own, Basic with no colon.)
    for header in (
        real,
        f"Token {real}",
        "Basic " + base64.b64encode(real.encode()).decode(),
    ):
        line = refused({"Authorization": header})
        assert "no key could be read" in line, header[:12]
        assert _no_part_of(real, line) and _no_part_of(header.split(" ")[-1], line)

    # A key that was switched off.
    res = ctx.client.post(f"/api/voyage/admin/keys/{tracker['id']}/revoke", headers=ctx.admin)
    assert res.status_code == 200
    line = refused(bearer(real))
    assert "switched off" in line and _no_part_of(real, line)

    # Whatever the reason, the caller is told the same thing.
    assert all(answer == answers[0] for answer in answers)


def test_the_refusal_note_holds_nothing_the_caller_wrote(ctx, caplog):
    ctx.configure()
    # An address with terminal control characters in it, as percent-escapes.
    with caplog.at_level("INFO", logger=voyage_routes.logger.name):
        res = ctx.client.put("/api/voyage/photos/x%1B%5B1A%1B%5B2Kfake", content=b"x")
    assert res.status_code == 401
    line = " ".join(record.getMessage() for record in caplog.records)
    assert "no key was sent" in line
    assert "\x1b" not in line and "fake" not in line
    # The address as the code names it, not as it was typed.
    assert "/voyage/photos/{photo_id}" in line


@pytest.mark.parametrize("host", ["[", "[::1", "a]b", "h/any text "])
def test_a_refused_request_with_a_broken_host_name_is_still_just_refused(ctx, host):
    res = ctx.client.post(
        "/api/voyage/track",
        json={"_type": "location", "lat": LAT, "lon": LON, "tst": NOW - HOUR},
        headers={"Host": host},
    )
    assert res.status_code == 401


def test_a_key_arrives_whole_when_the_user_name_is_not_plain_ascii(ctx):
    # Some apps send the Basic credentials in Latin-1, not UTF-8.
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    fix = {"_type": "location", "lat": LAT, "lon": LON, "tst": NOW - HOUR}
    for encoding in ("latin-1", "utf-8"):
        basic = base64.b64encode(f"Adrián:{tracker}".encode(encoding)).decode()
        res = ctx.client.post("/api/voyage/track", json=fix, headers={"Authorization": f"Basic {basic}"})
        assert res.status_code == 200, encoding


def test_tracker_app_other_messages_are_accepted_and_ignored(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    res = ctx.client.post(
        "/api/voyage/track", json={"_type": "status", "android": {}}, headers=bearer(tracker)
    )
    assert (res.status_code, res.json()) == (200, [])
    res = ctx.client.post("/api/voyage/track", content=b"", headers=bearer(tracker))
    assert (res.status_code, res.json()) == (200, [])
    assert ctx.public()["track"] == []


def test_track_endpoint_requires_a_key(ctx):
    res = ctx.client.post(
        "/api/voyage/track", json={"_type": "location", "lat": LAT, "lon": LON, "tst": NOW}
    )
    assert res.status_code == 401


def test_repeated_fix_is_stored_once(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    for _ in range(3):
        ctx.fix(tracker, LAT, LON, NOW - HOUR)
    assert len(ctx.public()["track"]) == 1


def test_tracker_fixes_closer_than_two_minutes_are_thinned(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    start = NOW - HOUR
    for seconds in (0, 30, 60, 90, 130, 150, 260):
        assert ctx.fix(tracker, LAT, LON - seconds * 0.00005, start + seconds).status_code == 200
    assert [point[2] - start for point in ctx.public()["track"]] == [0, 130, 260]


def test_junk_fixes_are_not_stored(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    ctx.fix(tracker, LAT, LON, NOW - 3 * HOUR)
    # Null island, out of range, in the future, hopeless accuracy, not numbers.
    ctx.fix(tracker, 0.0, 0.0, NOW - 2 * HOUR)
    ctx.fix(tracker, 95.0, LON, NOW - 2 * HOUR)
    ctx.fix(tracker, LAT, LON, NOW + 5 * HOUR)
    ctx.fix(tracker, LAT, LON - 0.01, NOW - 2 * HOUR, acc=5000)
    res = ctx.client.post(
        "/api/voyage/track",
        content=b'{"_type":"location","lat":NaN,"lon":Infinity,"tst":NaN}',
        headers=bearer(tracker),
    )
    assert (res.status_code, res.json()) == (200, [])

    state = ctx.client.get("/api/voyage/admin/state", headers=ctx.admin).json()
    assert state["positions"]["total"] == 1
    assert len(ctx.public()["track"]) == 1


def test_an_impossible_jump_is_kept_but_not_drawn(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    ctx.fix(tracker, LAT, LON, NOW - 5 * HOUR)
    # 600 nm in half an hour: stored, but held back from the public track.
    ctx.fix(tracker, LAT + 10, LON, NOW - 4.5 * HOUR)
    assert len(ctx.public()["track"]) == 1
    # The boat carries on from where it was: the jump stays out.
    ctx.fix(tracker, LAT - 0.05, LON - 0.1, NOW - 4 * HOUR)
    ctx.fix(tracker, LAT - 0.10, LON - 0.2, NOW - 3 * HOUR)
    track = ctx.public()["track"]
    assert [point[2] for point in track] == [NOW - 5 * HOUR, NOW - 4 * HOUR, NOW - 3 * HOUR]

    state = ctx.client.get("/api/voyage/admin/state", headers=ctx.admin).json()
    assert state["positions"]["total"] == 4
    assert state["positions"]["public_total"] == 3


def test_one_wrong_position_cannot_hide_the_real_track(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    crew = ctx.make_key("Ioana")["key"]

    # The tracker has been silent for a while; an entry arrives with a confident
    # but wrong position (a phone reporting where its Wi-Fi router used to be).
    ctx.fix(tracker, LAT, LON, NOW - 30 * HOUR)
    wrong = entry_body(
        written_at=iso(NOW - 10 * HOUR), position={"lat": 45.0, "lon": 25.0, "accuracy": 40}
    )
    assert ctx.client.post("/api/voyage/entries", json=wrong, headers=bearer(crew)).status_code == 200

    # Then the tracker uploads its backlog of real fixes.
    real = [NOW - hours * HOUR for hours in range(29, 0, -2)]
    for index, ts in enumerate(real):
        ctx.fix(tracker, LAT - 0.02 * (index + 1), LON - 0.2 * (index + 1), ts)

    data = ctx.public()
    times = [point[2] for point in data["track"]]
    assert all(ts in times for ts in real), "every real fix is drawn"
    assert NOW - 10 * HOUR not in times, "the wrong position is not"
    # The entry is pinned on the track, not at the wrong coordinates.
    pinned = data["entries"][0]["pos"]
    assert abs(pinned[0] - 45.0) > 10 and abs(pinned[1] - LON) < 5


def test_track_recovers_from_a_wrong_first_position(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    ctx.fix(tracker, LAT + 10, LON, NOW - 6 * HOUR)  # wrong, and first
    real = [NOW - 5 * HOUR, NOW - 4 * HOUR, NOW - 3 * HOUR]
    for index, ts in enumerate(real):
        ctx.fix(tracker, LAT, LON - 0.1 * index, ts)
    assert [point[2] for point in ctx.public()["track"]][-3:] == real

    # The admin clears the bad period, however far back it is.
    res = ctx.client.post(
        "/api/voyage/admin/positions/delete-period",
        json={"start": iso(NOW - 7 * HOUR), "end": iso(NOW - 5.5 * HOUR)},
        headers=ctx.admin,
    )
    assert (res.status_code, res.json()["deleted"]) == (200, 1)
    assert [point[2] for point in ctx.public()["track"]] == real


def test_crew_can_send_a_position_by_hand(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    res = ctx.client.post(
        "/api/voyage/positions",
        json={"lat": LAT, "lon": LON, "t": iso(NOW - HOUR), "accuracy": 12},
        headers=bearer(key),
    )
    assert res.status_code == 200
    assert res.json()["stored"] is True
    assert len(ctx.public()["track"]) == 1


def test_admin_can_delete_a_position(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    ctx.fix(tracker, LAT, LON, NOW - HOUR)
    state = ctx.client.get("/api/voyage/admin/state", headers=ctx.admin).json()
    position_id = state["positions"]["last"][0]["id"]
    res = ctx.client.delete(f"/api/voyage/admin/positions/{position_id}", headers=ctx.admin)
    assert res.status_code == 200
    assert ctx.public()["track"] == []


# --------------------------------------------------------------------------- entries


def entry_body(**overrides) -> dict:
    body = {
        "id": str(uuid.uuid4()),
        "written_at": iso(NOW - 5 * HOUR),
        "title": "Flying fish for breakfast",
        "body": "Four on deck at sunrise.",
    }
    body.update(overrides)
    return body


def test_entry_appears_signed_and_takes_its_position_from_the_track(ctx):
    ctx.configure()
    tracker = ctx.make_key("Phone", "tracker")["key"]
    key = ctx.make_key("Ioana")["key"]
    ctx.fix(tracker, 24.0, -20.0, NOW - 6 * HOUR)
    ctx.fix(tracker, 23.8, -20.6, NOW - 4 * HOUR)

    res = ctx.client.post("/api/voyage/entries", json=entry_body(), headers=bearer(key))
    assert res.status_code == 200, res.text

    entries = ctx.public()["entries"]
    assert len(entries) == 1
    assert entries[0]["author"] == "Ioana"
    assert entries[0]["title"] == "Flying fish for breakfast"
    # Half way between the two fixes around it.
    assert entries[0]["pos"] == pytest.approx([23.9, -20.3], abs=0.001)


def test_entry_position_from_device_is_used_when_accurate(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    good = entry_body(position={"lat": LAT, "lon": LON, "accuracy": 15})
    bad = entry_body(
        written_at=iso(NOW - 4 * HOUR), position={"lat": 51.5, "lon": -0.1, "accuracy": 25000}
    )
    assert ctx.client.post("/api/voyage/entries", json=good, headers=bearer(key)).status_code == 200
    assert ctx.client.post("/api/voyage/entries", json=bad, headers=bearer(key)).status_code == 200

    data = ctx.public()
    by_id = {entry["id"]: entry for entry in data["entries"]}
    assert by_id[good["id"]]["pos"] == [LAT, LON]
    # The inaccurate one falls back to the track, which here is the good entry's own fix.
    assert by_id[bad["id"]]["pos"] == pytest.approx([LAT, LON], abs=0.001)
    # An accurate device position also extends the track.
    assert len(data["track"]) == 1


def test_entry_written_before_departure_is_shown_without_position(ctx):
    ctx.configure(departure_h=+72)
    key = ctx.make_key()["key"]
    body = entry_body(written_at=iso(NOW), position={"lat": 45.0, "lon": 25.0, "accuracy": 10})
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    entries = ctx.public()["entries"]
    assert len(entries) == 1
    assert entries[0]["pos"] is None


def test_resending_an_entry_does_not_duplicate_it(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    body = entry_body()
    for _ in range(3):
        assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    assert len(ctx.public()["entries"]) == 1


def test_entry_cannot_be_overwritten_with_another_key(ctx):
    ctx.configure()
    first = ctx.make_key("Adrian")["key"]
    second = ctx.make_key("Ioana")["key"]
    body = entry_body()
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(first)).status_code == 200
    res = ctx.client.post(
        "/api/voyage/entries", json={**body, "title": "Hijacked"}, headers=bearer(second)
    )
    assert res.status_code == 409
    assert ctx.public()["entries"][0]["title"] == "Flying fish for breakfast"


def test_entry_limits(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    post = lambda body: ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key))  # noqa: E731
    assert post(entry_body(title="", body="")).status_code == 422
    assert post(entry_body(title="x" * 500)).status_code == 422
    assert post(entry_body(body="x" * 20000)).status_code == 422
    assert post(entry_body(id="../../etc/passwd")).status_code == 422
    assert post(entry_body(written_at="yesterday")).status_code == 422
    assert post(entry_body(photo_ids=[str(uuid.uuid4())])).status_code == 409
    assert ctx.public()["entries"] == []


def test_deleting_an_entry_removes_the_position_it_brought(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    body = entry_body(position={"lat": LAT, "lon": LON, "accuracy": 10})
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    assert len(ctx.public()["track"]) == 1
    assert ctx.client.delete(f"/api/voyage/admin/entries/{body['id']}", headers=ctx.admin).status_code == 200
    assert ctx.public()["track"] == []


def test_admin_can_delete_an_entry_with_its_photos(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    photo_id = str(uuid.uuid4())
    ctx.client.put(
        f"/api/voyage/photos/{photo_id}",
        content=jpeg_bytes(400, 300),
        headers={**bearer(key), "Content-Type": "image/jpeg"},
    )
    body = entry_body(photo_ids=[photo_id])
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    assert ctx.public()["entries"][0]["photos"][0]["id"] == photo_id

    res = ctx.client.delete(f"/api/voyage/admin/entries/{body['id']}", headers=ctx.admin)
    assert res.status_code == 200
    assert ctx.public()["entries"] == []
    assert ctx.client.get(f"/api/voyage/photos/{photo_id}").status_code == 404


# --------------------------------------------------------------------------- photos


def test_photo_is_reencoded_shrunk_and_stripped(ctx):
    key = ctx.make_key()["key"]
    photo_id = str(uuid.uuid4())
    res = ctx.client.put(
        f"/api/voyage/photos/{photo_id}",
        content=jpeg_bytes(3000, 2000, exif=True),
        headers={**bearer(key), "Content-Type": "image/jpeg"},
    )
    assert res.status_code == 200, res.text
    assert (res.json()["w"], res.json()["h"]) == (1600, 1067)

    full = ctx.client.get(f"/api/voyage/photos/{photo_id}")
    assert full.status_code == 200
    assert full.headers["content-type"] == "image/jpeg"
    assert full.headers["cache-control"] == "public, max-age=86400"
    assert full.headers["x-content-type-options"] == "nosniff"
    assert b"SecretCameraMaker" not in full.content
    assert Image.open(io.BytesIO(full.content)).size == (1600, 1067)

    thumb = ctx.client.get(f"/api/voyage/photos/{photo_id}?size=thumb")
    assert max(Image.open(io.BytesIO(thumb.content)).size) == voyage_core.THUMB_EDGE


def test_photo_upload_rejects_what_is_not_a_photo(ctx):
    key = ctx.make_key()["key"]
    put = lambda content, **headers: ctx.client.put(  # noqa: E731
        f"/api/voyage/photos/{uuid.uuid4()}",
        content=content,
        headers={**bearer(key), "Content-Type": "image/jpeg", **headers},
    )
    assert put(b"<?php echo 1; ?>").status_code == 415
    assert put(b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>").status_code == 415
    assert put(b"").status_code == 415
    assert put(b"x" * (voyage_core.MAX_UPLOAD_BYTES + 1)).status_code == 413
    assert ctx.client.put(
        f"/api/voyage/photos/{uuid.uuid4()}", content=jpeg_bytes(50, 50)
    ).status_code == 401


def test_photo_metadata_and_oversized_images_do_not_get_through(ctx):
    key = ctx.make_key()["key"]
    headers = {**bearer(key), "Content-Type": "image/jpeg"}

    image = Image.new("RGB", (300, 200), (10, 20, 30))
    buffer = io.BytesIO()
    image.save(buffer, "JPEG", comment=b"SecretComment")
    photo_id = str(uuid.uuid4())
    assert ctx.client.put(f"/api/voyage/photos/{photo_id}", content=buffer.getvalue(), headers=headers).status_code == 200
    assert b"SecretComment" not in ctx.client.get(f"/api/voyage/photos/{photo_id}").content

    # More pixels than any photo the log page sends: refused before decoding.
    big = Image.new("L", (5000, 4000))
    buffer = io.BytesIO()
    big.save(buffer, "PNG")
    res = ctx.client.put(f"/api/voyage/photos/{uuid.uuid4()}", content=buffer.getvalue(), headers=headers)
    assert res.status_code == 415


def test_photo_cannot_be_replaced_with_another_key(ctx):
    first = ctx.make_key("Adrian")["key"]
    second = ctx.make_key("Ioana")["key"]
    photo_id = str(uuid.uuid4())
    headers = {"Content-Type": "image/jpeg"}
    url = f"/api/voyage/photos/{photo_id}"
    assert ctx.client.put(url, content=jpeg_bytes(200, 100), headers={**bearer(first), **headers}).status_code == 200
    # Same person retrying is fine.
    assert ctx.client.put(url, content=jpeg_bytes(200, 100), headers={**bearer(first), **headers}).status_code == 200
    assert ctx.client.put(url, content=jpeg_bytes(300, 300), headers={**bearer(second), **headers}).status_code == 409
    assert Image.open(io.BytesIO(ctx.client.get(url).content)).size == (200, 100)


# --------------------------------------------------------------------------- freeze


def test_freeze_stops_every_write_and_unfreeze_restores_them(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    tracker = ctx.make_key("Phone", "tracker")["key"]

    res = ctx.client.post("/api/voyage/admin/freeze", json={"frozen": True}, headers=ctx.admin)
    assert res.status_code == 200
    assert ctx.client.get("/api/voyage/me", headers=bearer(key)).json()["frozen"] is True

    assert ctx.client.post("/api/voyage/entries", json=entry_body(), headers=bearer(key)).status_code == 423
    assert ctx.fix(tracker, LAT, LON, NOW - HOUR).status_code == 423
    assert ctx.client.post(
        "/api/voyage/positions", json={"lat": LAT, "lon": LON}, headers=bearer(key)
    ).status_code == 423
    assert ctx.client.put(
        f"/api/voyage/photos/{uuid.uuid4()}",
        content=jpeg_bytes(50, 50),
        headers={**bearer(key), "Content-Type": "image/jpeg"},
    ).status_code == 423
    data = ctx.public()
    assert data["track"] == [] and data["entries"] == []

    ctx.client.post("/api/voyage/admin/freeze", json={"frozen": False}, headers=ctx.admin)
    assert ctx.client.post("/api/voyage/entries", json=entry_body(), headers=bearer(key)).status_code == 200
    assert len(ctx.public()["entries"]) == 1


def test_log_translations_are_shared_and_updated_only_for_changed_text(monkeypatch):
    from services import voyage_translation as tr

    calls = []

    async def fake(title, body):
        calls.append(body)
        return {"source": "de", "versions": {"ro": {"title": "Titlu", "body": "Text"}}}

    monkeypatch.setattr(tr, "translate", fake)

    async def check():
        db = AsyncMongoMockClient().test
        entries = db.voyage_entries
        await entries.insert_one({"_id": "old-entry", "title": "Titel", "body": "Meer"})
        await asyncio.gather(tr.process_one(entries), tr.process_one(entries))
        saved = await entries.find_one({})
        assert saved["translation"]["versions"]["ro"]["title"] == "Titlu"
        assert saved["translation_revision"] == tr.revision("Titel", "Meer")
        assert not await tr.process_one(entries)
        await entries.update_one({}, {"$set": {"body": "Wind", "text_revision": tr.revision("Titel", "Wind")}})
        assert await tr.process_one(entries)
        assert calls == ["Meer", "Wind"]

    asyncio.run(check())


@pytest.mark.parametrize("source", ["en", "ro", "de", "da"])
def test_translation_provider_requests_only_other_languages(monkeypatch, source):
    from services import voyage_translation as tr

    targets = set(tr.LANGUAGES) - {source}

    requests = []
    def respond(request):
        requests.append(request)
        assert request.url.path == "/v1/chat/completions"
        body = json.loads(request.content)
        assert json.loads(body["messages"][-1]["content"]) == {"title": "Title", "body": "Body"}
        result = {"source": source, "versions": {
            lang: {"title": f"title-{lang}", "body": f"body-{lang}"} for lang in targets
        }}
        return httpx.Response(200, json={"choices": [
            {"finish_reason": "stop", "message": {"content": json.dumps(result)}}
        ]})

    client_type = httpx.AsyncClient
    monkeypatch.setenv("OPENAI_API_KEY", "test-only")
    monkeypatch.setattr(tr.httpx, "AsyncClient", lambda **kwargs: client_type(
        transport=httpx.MockTransport(respond), trust_env=False, **kwargs))
    result = asyncio.run(tr.translate("Title", "Body"))
    assert len(requests) == 1
    assert result["source"] == source
    assert result["versions"] == {
        lang: {"title": f"title-{lang}", "body": f"body-{lang}"} for lang in targets
    }


# --------------------------------------------------------------------------- the crew's own entries


def put_photo(ctx, key: str, quality: str = "", size=(400, 300)) -> str:
    photo_id = str(uuid.uuid4())
    res = ctx.client.put(
        f"/api/voyage/photos/{photo_id}{quality}",
        content=jpeg_bytes(*size),
        headers={**bearer(key), "Content-Type": "image/jpeg"},
    )
    assert res.status_code == 200, res.text
    return photo_id


def test_crew_corrects_an_entry_and_keeps_its_time_and_position(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    kept, dropped = put_photo(ctx, key), put_photo(ctx, key)
    body = entry_body(
        photo_ids=[kept, dropped], position={"lat": 24.0, "lon": -22.0, "accuracy": 8}
    )
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    before = ctx.public()["entries"][0]
    assert before["pos"] == [24.0, -22.0]

    mine = ctx.client.get("/api/voyage/entries/mine", headers=bearer(key)).json()["entries"]
    assert [(e["id"], e["title"], e["body"]) for e in mine] == [
        (body["id"], body["title"], body["body"])
    ]
    assert [photo["id"] for photo in mine[0]["photos"]] == [kept, dropped]

    # The correction comes without a position, as the page sends it.
    fixed = {**body, "title": "Flying fish for lunch", "photo_ids": [kept], "position": None}
    assert ctx.client.post("/api/voyage/entries", json=fixed, headers=bearer(key)).status_code == 200
    entries = ctx.public()["entries"]
    assert len(entries) == 1
    assert entries[0]["title"] == "Flying fish for lunch"
    assert entries[0]["time"] == before["time"]
    assert entries[0]["pos"] == [24.0, -22.0]
    assert [photo["id"] for photo in entries[0]["photos"]] == [kept]
    assert ctx.client.get(f"/api/voyage/photos/{kept}").status_code == 200
    assert ctx.client.get(f"/api/voyage/photos/{dropped}").status_code == 404


def test_an_old_entry_can_still_be_corrected(ctx, monkeypatch):
    ctx.configure(departure_h=-24 * 80)
    key = ctx.make_key()["key"]
    body = entry_body(written_at=iso(NOW - 50 * 24 * HOUR))
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    monkeypatch.setattr(voyage_routes.time, "time", lambda: NOW + 30 * 24 * HOUR)
    res = ctx.client.post(
        "/api/voyage/entries", json={**body, "title": "Corrected"}, headers=bearer(key)
    )
    assert res.status_code == 200, res.text
    # A new entry that old is still refused.
    fresh = entry_body(written_at=iso(NOW - 50 * 24 * HOUR))
    assert ctx.client.post("/api/voyage/entries", json=fresh, headers=bearer(key)).status_code == 422


def test_crew_deletes_only_their_own_entries(ctx):
    ctx.configure()
    mine, theirs = ctx.make_key("Adrian")["key"], ctx.make_key("Ioana")["key"]
    photo_id = put_photo(ctx, mine)
    body = entry_body(photo_ids=[photo_id], position={"lat": 24.0, "lon": -22.0, "accuracy": 8})
    other = entry_body(title="Ioana's watch")
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(mine)).status_code == 200
    assert ctx.client.post("/api/voyage/entries", json=other, headers=bearer(theirs)).status_code == 200

    listed = ctx.client.get("/api/voyage/entries/mine", headers=bearer(theirs)).json()["entries"]
    assert [entry["id"] for entry in listed] == [other["id"]]
    assert ctx.client.get("/api/voyage/entries/mine").status_code == 401

    res = ctx.client.delete(f"/api/voyage/entries/{body['id']}", headers=bearer(theirs))
    assert res.status_code == 409
    assert ctx.client.delete(f"/api/voyage/entries/{body['id']}").status_code == 401
    assert len(ctx.public()["entries"]) == 2

    res = ctx.client.delete(f"/api/voyage/entries/{body['id']}", headers=bearer(mine))
    assert res.status_code == 200
    assert [entry["id"] for entry in ctx.public()["entries"]] == [other["id"]]
    assert ctx.client.get(f"/api/voyage/photos/{photo_id}").status_code == 404
    assert ctx.client.delete(f"/api/voyage/entries/{body['id']}", headers=bearer(mine)).status_code == 404

    tracker = ctx.make_key("Phone", "tracker")["key"]
    res = ctx.client.delete(f"/api/voyage/entries/{other['id']}", headers=bearer(tracker))
    assert res.status_code == 403


def test_a_paused_log_takes_no_deletions(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    body = entry_body()
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    ctx.client.post("/api/voyage/admin/freeze", json={"frozen": True}, headers=ctx.admin)
    assert ctx.client.delete(f"/api/voyage/entries/{body['id']}", headers=bearer(key)).status_code == 423
    assert len(ctx.public()["entries"]) == 1


# --------------------------------------------------------------------------- photo quality


def test_a_photo_sent_at_full_quality_is_also_kept_large(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    best = put_photo(ctx, key, "?quality=max", size=(4200, 2800))
    usual = put_photo(ctx, key, size=(4200, 2800))
    small = put_photo(ctx, key, "?quality=max", size=(800, 600))

    def edge(photo_id: str, size: str) -> int:
        res = ctx.client.get(f"/api/voyage/photos/{photo_id}?size={size}")
        assert res.status_code == 200
        return max(Image.open(io.BytesIO(res.content)).size)

    assert (edge(best, "full"), edge(best, "max")) == (1600, 3840)
    assert (edge(usual, "full"), edge(usual, "max")) == (1600, 1600)
    assert (edge(small, "full"), edge(small, "max")) == (800, 800)

    body = entry_body(photo_ids=[best, usual, small])
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    photos = ctx.public()["entries"][0]["photos"]
    assert [photo.get("max", False) for photo in photos] == [True, False, False]
    assert (photos[0]["w"], photos[0]["h"]) == (1600, 1067)


# --------------------------------------------------------------------------- videos

PART = voyage_routes.VIDEO_PART_BYTES


def mp4_bytes(length: int) -> bytes:
    head = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom"
    return head + bytes(index % 251 for index in range(length - len(head)))


def put_video(ctx, key: str, data: bytes, video_id: str = "", **done) -> str:
    video_id = video_id or str(uuid.uuid4())
    parts = [data[start : start + PART] for start in range(0, len(data), PART)]
    for number, part in enumerate(parts):
        res = ctx.client.put(
            f"/api/voyage/videos/{video_id}/parts/{number}", content=part, headers=bearer(key)
        )
        assert res.status_code == 200, res.text
    res = ctx.client.post(
        f"/api/voyage/videos/{video_id}/finish",
        json={"parts": len(parts), "w": 1920, "h": 1080, "duration": 12.34, **done},
        headers=bearer(key),
    )
    assert res.status_code == 200, res.text
    return video_id


def test_video_arrives_in_parts_and_plays_by_byte_range(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    film = mp4_bytes(2 * PART + 1000)
    poster = put_photo(ctx, key)
    video_id = put_video(ctx, key, film, poster_id=poster)

    body = entry_body(photo_ids=[video_id])
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    assert ctx.public()["entries"][0]["photos"] == [
        {"id": video_id, "kind": "video", "w": 1920, "h": 1080, "dur": 12.3, "poster": poster}
    ]

    whole = ctx.client.get(f"/api/voyage/videos/{video_id}")
    assert whole.status_code == 200
    assert whole.headers["content-type"] == "video/mp4"
    assert whole.headers["accept-ranges"] == "bytes"
    assert whole.headers["x-content-type-options"] == "nosniff"
    assert whole.content == film

    def ranged(value: str):
        return ctx.client.get(f"/api/voyage/videos/{video_id}", headers={"Range": value})

    first = ranged("bytes=0-1")
    assert (first.status_code, first.content) == (206, film[:2])
    assert first.headers["content-range"] == f"bytes 0-1/{len(film)}"
    across = ranged(f"bytes={PART - 5}-{PART + 4}")
    assert (across.status_code, across.content) == (206, film[PART - 5 : PART + 5])
    tail = ranged(f"bytes={2 * PART - 10}-")
    assert tail.content == film[2 * PART - 10 :]
    assert tail.headers["content-length"] == str(1010)
    assert ranged("bytes=-300").content == film[-300:]
    assert ranged(f"bytes=0-{len(film) + 500}").content == film
    beyond = ranged(f"bytes={len(film)}-")
    assert beyond.status_code == 416
    assert beyond.headers["content-range"] == f"bytes */{len(film)}"

    # Sending it all again changes nothing.
    assert put_video(ctx, key, film, video_id=video_id) == video_id
    assert ctx.client.get(f"/api/voyage/videos/{video_id}").content == film

    # Deleting the entry removes the video and the picture shown before it plays.
    assert ctx.client.delete(f"/api/voyage/entries/{body['id']}", headers=bearer(key)).status_code == 200
    assert ctx.client.get(f"/api/voyage/videos/{video_id}").status_code == 404
    assert ctx.client.get(f"/api/voyage/photos/{poster}").status_code == 404


def test_video_upload_refuses_what_it_should(ctx):
    ctx.configure()
    key, other = ctx.make_key("Adrian")["key"], ctx.make_key("Ioana")["key"]
    video_id = str(uuid.uuid4())
    url = f"/api/voyage/videos/{video_id}"

    assert ctx.client.put(f"{url}/parts/0", content=mp4_bytes(500)).status_code == 401
    res = ctx.client.put(f"{url}/parts/0", content=b"<html>not a film</html>", headers=bearer(key))
    assert res.status_code == 415
    res = ctx.client.put(f"{url}/parts/0", content=jpeg_bytes(200, 100), headers=bearer(key))
    assert res.status_code == 415
    res = ctx.client.put(f"{url}/parts/0", content=b"", headers=bearer(key))
    assert res.status_code == 422
    res = ctx.client.put(f"{url}/parts/0", content=mp4_bytes(PART + 1), headers=bearer(key))
    assert res.status_code == 413
    res = ctx.client.put(
        f"{url}/parts/{voyage_routes.MAX_VIDEO_PARTS}", content=mp4_bytes(500), headers=bearer(key)
    )
    assert res.status_code == 413
    # Part 0 says what kind of file it is, so nothing is taken before it.
    res = ctx.client.put(f"{url}/parts/1", content=mp4_bytes(500), headers=bearer(key))
    assert (res.status_code, res.json()["missing_parts"]) == (409, [0])

    assert ctx.client.put(f"{url}/parts/0", content=mp4_bytes(PART), headers=bearer(key)).status_code == 200
    assert ctx.client.put(f"{url}/parts/1", content=mp4_bytes(500), headers=bearer(other)).status_code == 409
    done = {"parts": 3, "w": 0, "h": 0, "duration": 0}
    assert ctx.client.post(f"{url}/finish", json=done, headers=bearer(other)).status_code == 409
    res = ctx.client.post(f"{url}/finish", json=done, headers=bearer(key))
    assert (res.status_code, res.json()["missing_parts"]) == (409, [1, 2])

    # Not finished: it cannot be watched, nor put on an entry.
    assert ctx.client.get(url).status_code == 404
    res = ctx.client.post(
        "/api/voyage/entries", json=entry_body(photo_ids=[video_id]), headers=bearer(key)
    )
    assert (res.status_code, res.json()["missing_photos"]) == (409, [video_id])
    # Nor can someone else's finished video.
    theirs = put_video(ctx, other, mp4_bytes(900))
    res = ctx.client.post(
        "/api/voyage/entries", json=entry_body(photo_ids=[theirs]), headers=bearer(key)
    )
    assert res.status_code == 409


def test_a_video_dropped_in_a_correction_is_removed(ctx):
    ctx.configure()
    key = ctx.make_key()["key"]
    photo_id, video_id = put_photo(ctx, key), put_video(ctx, key, mp4_bytes(3000))
    body = entry_body(photo_ids=[photo_id, video_id])
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(key)).status_code == 200
    kinds = [photo.get("kind", "photo") for photo in ctx.public()["entries"][0]["photos"]]
    assert kinds == ["photo", "video"]

    res = ctx.client.post(
        "/api/voyage/entries", json={**body, "photo_ids": [photo_id]}, headers=bearer(key)
    )
    assert res.status_code == 200
    assert ctx.client.get(f"/api/voyage/videos/{video_id}").status_code == 404
    assert ctx.client.get(f"/api/voyage/photos/{photo_id}").status_code == 200

    quicktime = b"\x00\x00\x00\x14ftypqt  " + bytes(200)
    webm = b"\x1a\x45\xdf\xa3" + bytes(200)
    for data, expected in ((quicktime, "video/quicktime"), (webm, "video/webm")):
        other_id = put_video(ctx, key, data)
        assert ctx.client.get(f"/api/voyage/videos/{other_id}").headers["content-type"] == expected


# --------------------------------------------------------------------------- a crossing that is off


def test_a_cancelled_crossing_says_so_and_follows_nothing(ctx):
    ctx.configure(departure_h=-48)
    tracker = ctx.make_key("Phone", "tracker")["key"]
    crew = ctx.make_key()["key"]
    assert ctx.fix(tracker, 26.0, -18.0, NOW - 10 * HOUR).status_code == 200
    body = entry_body(position={"lat": 26.0, "lon": -18.0, "accuracy": 8})
    assert ctx.client.post("/api/voyage/entries", json=body, headers=bearer(crew)).status_code == 200
    before = ctx.public()
    assert before["status"] == "under_way" and before["track"] and before["voyage"]["cancelled"] is False

    ctx.configure(departure_h=-48, cancelled=True)
    after = ctx.public()
    assert after["status"] == "cancelled"
    assert after["voyage"]["cancelled"] is True
    assert (after["track"], after["weather"], after["sea"]) == ([], None, False)
    # The logbook stays, without a place on a map that follows nothing.
    assert [(entry["title"], entry["pos"]) for entry in after["entries"]] == [(body["title"], None)]

    # An admin page that does not know of the switch leaves it as it is.
    ctx.configure(departure_h=-48)
    assert ctx.public()["status"] == "cancelled"
    ctx.configure(departure_h=-48, cancelled=False)
    assert ctx.public()["status"] == "under_way"
    assert ctx.public()["track"]


def test_a_crossing_can_be_cancelled_before_it_has_a_date(ctx):
    ctx.configure(departure=None, cancelled=True)
    data = ctx.public()
    assert data["status"] == "cancelled"
    assert data["voyage"]["departure"] is None and data["weather"] is None


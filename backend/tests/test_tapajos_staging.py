"""Offline package, assignment, conflict and operator checks."""

import json
import sys
import uuid
from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.ingestion.staging_promotion_runner import TargetValidationError
from app.models.domain import IngestionRun, Route
from scripts import tapajos_package as packages
from scripts import tapajos_staging as cli
from scripts import tapajos_vila_socorro as vila


async def test_vila_keeps_two_full_roads_and_an_unmapped_transfer() -> None:
    package = packages.prepare("vila_socorro")
    preview = await vila.inspect(None)
    assert preview["segments_per_origin"] == 3
    assert preview["derivatives"] == ["card", "hero", "thumb"]
    assert preview["origins"] == list(packages.DEPARTURES)[:4]
    db = AsyncMock()
    for row, corridor in zip(package.snapshots, vila.road_lines(package.osrm), strict=True):
        assert corridor["geometry"] == {
            "type": "MultiLineString",
            "coordinates": [
                row["geometry"]["coordinates"],
                package.osrm["onward"]["geometry"]["coordinates"],
            ],
        }
        origin = uuid.uuid5(package.id, row["code"])
        await vila.insert_trip(db, package, row["code"], origin)
        first, transfer, last = [c.args[1] for c in db.execute.await_args_list[-3:]]
        assert first["origin"] == transfer["origin"] == last["origin"] == origin
        assert [first["position"], transfer["position"], last["position"]] == [1, 2, 3]
        assert first["end_name"] == transfer["start_name"]
        assert transfer["end_name"] == last["start_name"]
        assert transfer["mode"] == "ferry"
        assert transfer["duration_s"] is transfer["line"] is transfer["distance_m"] is None
        assert json.loads(first["line"]) == row["geometry"]
        assert json.loads(last["line"]) == package.osrm["onward"]["geometry"]
    assert db.execute.await_count == 12
    package.osrm["ferry"] = {"type": "LineString"}
    with pytest.raises(ValueError, match="balsa"):
        vila.validate_trip(package.route, package.osrm)


@pytest.mark.parametrize("destination", ["ponta_de_pedras", "aramanai", "vila_socorro"])
async def test_segment_changes_affect_only_vila_receipt(destination: str) -> None:
    package = packages.prepare(destination)
    db = AsyncMock()
    db.scalars.return_value = []
    await cli._state(db, package.id, lock=True)
    statements = [str(c.args[0]) for c in db.scalars.await_args_list]
    assert all(sql.endswith("FOR UPDATE") for sql in statements)
    assert any("route_itinerary_segments" in sql for sql in statements) == package.multimodal


@pytest.mark.parametrize(("name", "size"), [("ponta_de_pedras", 4), ("aramanai", 5)])
async def test_local_entrypoint(name: str, size: int, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(cli, "create_async_engine", MagicMock(side_effect=AssertionError))
    package = packages.prepare(name)
    report = await cli.run(name, None)
    assert report["origins"] == size
    assert package.sha == packages.prepare(name).sha
    assert report["status"] == "local"
    assert all(s["modes"] == ["driving"] for s in package.snapshots)


def test_provisional_package_cannot_publish(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    package = packages.prepare("aramanai")
    package.route.update(access_verified=False, reviewed_actor_ids=[], cover=None)
    package.osrm["status"] = "draft"
    (tmp_path / "tapajos_aramanai.json").write_text(json.dumps(package.route))
    (tmp_path / "tapajos_aramanai_osrm.json").write_text(json.dumps(package.osrm))
    monkeypatch.setattr(packages, "DATA", tmp_path)
    assert len(packages.prepare("aramanai").blockers) == 4
    package.route["city"] = "Santarém"
    (tmp_path / "tapajos_aramanai.json").write_text(json.dumps(package.route))
    with pytest.raises(ValueError, match="Identidade"):
        packages.prepare("aramanai")


def test_empty_review_never_activates_legacy(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    package = packages.prepare("aramanai")
    package.route.update(reuse_public_pindobal=True, reviewed_actor_ids=[])
    package.route["cover"] = None
    (tmp_path / "tapajos_aramanai.json").write_text(json.dumps(package.route))
    (tmp_path / "tapajos_aramanai_osrm.json").write_text(json.dumps(package.osrm))
    monkeypatch.setattr(packages, "DATA", tmp_path)
    blocked = packages.prepare("aramanai")
    assert "catálogo sem vínculos revisados" in blocked.blockers
    assert not blocked.reviewed


@pytest.mark.parametrize("fault", ["mode", "hash", "metrics", "order", "bounds", "origin"])
def test_reject_wrong_snapshot(fault: str) -> None:
    package = packages.prepare("ponta_de_pedras")
    first = package.snapshots[0]
    if fault == "mode":
        first["modes"].append("ferry")
    elif fault == "hash":
        first["geometry"]["coordinates"][1][0] += 0.001
    elif fault == "metrics":
        first["duration_s"] = 0
    elif fault == "order":
        package.osrm["snapshots"].reverse()
    elif fault == "bounds":
        first["bounds"]["max_lon"] += 0.5
    else:
        first["requested"][0] = [-55, -3]
    with pytest.raises(ValueError):
        packages.validate_lines(package.osrm, package.route["slug"])


def test_forecast_filters_and_combines_overlaps() -> None:
    shared, airport, city, draft, missing = [str(uuid.uuid4()) for _ in range(5)]
    package = replace(
        packages.prepare("ponta_de_pedras"), reviewed=frozenset({shared, airport}), blockers=[]
    )
    package.route.pop("reuse_public_pindobal", None)
    row = {
        "ambiguous": False,
        "pindobal": True,
        "type_slug": "pousada_hotel",
        "status": "published",
        "id": shared,
        "distance": 1000.0,
        "code": "porto",
        "located": True,
        "published": True,
        "in_scope": True,
        "version": 1,
        "revision": "123",
    }
    rows = [
        row,
        {**row, "code": "rodoviaria", "distance": 999.0},
        {**row, "id": airport, "code": "aeroporto"},
        {**row, "id": city, "in_scope": False},
        {**row, "id": draft, "published": None},
        {**row, "id": missing, "code": None, "located": False},
    ]
    report, links = cli.forecast(package, rows)
    assert not report["blockers"]
    assert "review" not in report
    review, _ = cli.forecast(package, rows, review_ids=True)
    assert review["linked_to_pindobal"] == 3
    assert review["review"][shared]["origins"] == ["porto", "rodoviaria"]
    assert set(review["review"][airport]) == {
        "origins",
        "pindobal",
        "type",
        "status",
        "legacy_candidate",
    }
    assert report["regional"] == 5 and report["without_location"] == 1
    assert report["eligible"] == 3 and report["actor_links"] == 2
    assert links[shared]["flags"] == {"porto": True, "rodoviaria": True}
    assert links[shared]["distance"] == 999.0
    assert links[airport]["flags"] == {"aeroporto": True}
    assert cli.forecast(package, reversed(rows)) == (report, links)
    blocked = replace(package, reviewed=frozenset({city, draft, missing}))
    denied, empty = cli.forecast(blocked, rows)
    assert not empty and denied["rejected_reviews"] == 3 and denied["blockers"]


def test_legacy_requires_explicit_decision_and_reviewed_public_identity() -> None:
    actor = str(uuid.uuid4())
    package = replace(packages.prepare("aramanai"), reviewed=frozenset({actor}), blockers=[])
    package.route.pop("reuse_public_pindobal", None)
    row = {
        "id": actor,
        "pindobal": True,
        "published": None,
        "status": None,
        "version": None,
        "revision": "123",
        "type_slug": "pousada_hotel",
        "ambiguous": False,
        "distance": 70,
        "code": "porto",
        "located": True,
        "in_scope": True,
    }
    assert cli.forecast(package, [row])[0]["blockers"]
    package.route["reuse_public_pindobal"] = True
    report, links = cli.forecast(package, [row])
    assert not report["blockers"] and list(links) == [actor]
    assert report["per_origin"]["porto"]["published"] == 0
    changes: list[dict[str, object]] = [
        {"pindobal": False},
        {"ambiguous": True},
        {"type_slug": None},
        {"type_slug": "comercio_eventos"},
        {"id": str(uuid.uuid4())},
        {"status": "draft"},
        {"status": "review"},
        {"status": "archived"},
    ]
    for change in changes:
        rejected, none = cli.forecast(package, [{**row, **change}])
        assert rejected["blockers"] and not none


@pytest.mark.parametrize("status", ["active", "archived"])
async def test_receipt_protects_later_curation(
    status: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    package = packages.prepare("ponta_de_pedras")
    region = uuid.uuid4()
    route = Route(id=package.id, slug=package.route["slug"], status=status, region_id=region)
    receipt = IngestionRun(
        status="completed",
        stats={},
        parameters={
            "target": "test",
            "package": package.sha,
            "approval": "a" * 64,
            "state": "original",
        },
    )
    db = AsyncMock()
    db.scalars.side_effect = [
        MagicMock(one=MagicMock(return_value=region)),
        MagicMock(one_or_none=MagicMock(return_value=route)),
    ] * 2
    db.get.side_effect = [receipt, receipt if status == "archived" else None] * 2
    monkeypatch.setattr(cli, "_state", AsyncMock(side_effect=["original", "changed"]))
    report, links, _, saved = await cli._inspect(db, package, "test", lock=False)
    assert saved is route and report["status"] == status and not links
    with pytest.raises(ValueError, match="alterado"):
        await cli._inspect(db, package, "test", lock=True)
    db.flush.assert_not_called()


async def test_unsafe_target_never_connects(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    env = tmp_path / "sample"
    env.write_text("APP_ENV=production\nSUPABASE_URL=https://example.org\nDATABASE_URL=invalid")
    monkeypatch.setattr(cli, "create_async_engine", MagicMock(side_effect=AssertionError))
    with pytest.raises(TargetValidationError):
        await cli.run("aramanai", env)
    with pytest.raises(ValueError):
        await cli.run("aramanai", None, apply="a" * 64)
    with pytest.raises(ValueError):
        await cli.run("aramanai", env, apply="a" * 64, revert="a" * 64)
    with pytest.raises(TargetValidationError):
        await cli._upload(packages.prepare("aramanai"), "unknown", "fixture")


@pytest.mark.parametrize("status", ["active", "archived"])
async def test_replay_never_reaches_storage_or_mutations(
    status: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    # The operator boundary is simulated. No DB, credentials or requests.
    approval = "a" * 64
    env = {"APP_ENV": "staging", "SUPABASE_URL": "fixture", "DATABASE_URL": "fixture"}
    monkeypatch.setattr(cli, "dotenv_values", MagicMock(return_value=env))
    monkeypatch.setattr(cli, "validate_environment_config", MagicMock(return_value="test"))
    monkeypatch.setattr(cli, "normalize_database_url", MagicMock(return_value="fixture"))
    monkeypatch.setattr(cli, "assert_interactive_terminal", MagicMock())
    monkeypatch.setitem(
        sys.modules,
        "app.core.config",
        SimpleNamespace(
            settings=SimpleNamespace(
                APP_ENV="staging", SUPABASE_URL="fixture", DATABASE_URL=MagicMock()
            )
        ),
    )
    engine = AsyncMock()
    monkeypatch.setattr(cli, "create_async_engine", MagicMock(return_value=engine))
    db = MagicMock()
    db.execute = AsyncMock()
    db.__aenter__.return_value = db
    monkeypatch.setattr(cli, "AsyncSession", MagicMock(return_value=db))
    forbidden = MagicMock(side_effect=AssertionError)
    monkeypatch.setattr(cli, "staging_atomic_lock_transaction", forbidden)
    monkeypatch.setattr(cli, "_upload", forbidden)
    monkeypatch.setattr(
        cli,
        "_inspect",
        AsyncMock(
            return_value=(
                {"status": status, "approval": approval},
                {},
                uuid.uuid4(),
                None,
            )
        ),
    )
    report = await cli.run(
        "ponta_de_pedras",
        Path("fixture"),
        apply=approval if status == "active" else None,
        revert=approval if status == "archived" else None,
    )
    assert report["changed"] is False
    assert str(db.execute.await_args.args[0]) == "SET TRANSACTION READ ONLY"
    forbidden.assert_not_called()
    engine.dispose.assert_awaited_once()

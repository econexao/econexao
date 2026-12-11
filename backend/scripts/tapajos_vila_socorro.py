"""Assemble disconnected road legs and simulate the Vila Socorro catalog, read only."""

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Any

from dotenv import dotenv_values
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from app.ingestion.staging_promotion_runner import (
    normalize_database_url,
    validate_environment_config,
)
from app.schemas.envelopes import RouteSegmentSchema
from app.services.media_processor import MediaProcessor
from scripts.tapajos_package import DATA, DEPARTURES, digest, require
from scripts.tapajos_staging import CORRIDORS


def itineraries(data: dict[str, Any]) -> dict[str, list[RouteSegmentSchema]]:
    approaches = data["approaches"]
    require([a["code"] for a in approaches] == list(DEPARTURES)[:4], "Origens incorretas.")
    require(data["ferry"] is None, "Traçado de balsa exige nova revisão.")
    ramp, port = "Terminal na Prainha", "Porto do Aninduba"

    def road(row: dict[str, Any], start: str, end: str) -> RouteSegmentSchema:
        require(
            row["geometry"]["type"] == "LineString"
            and digest(row["geometry"]) == row["geometry_sha256"]
            and row["modes"] == ["driving"],
            "Geometria ou modo inválido.",
        )
        return RouteSegmentSchema(
            mode="road",
            start_name=start,
            end_name=end,
            geojson=row["geometry"],
            distance_m=round(row["distance_m"]),
            duration_s=round(row["duration_s"]),
        )

    onward = road(data["onward"], port, "Vila Socorro")
    return {
        row["code"]: [
            road(row, row["name"], ramp),
            RouteSegmentSchema(mode="ferry", start_name=ramp, end_name=port),
            onward,
        ]
        for row in approaches
    }


async def inspect(env_file: Path | None) -> dict[str, Any]:
    legs = itineraries(json.loads((DATA / "tapajos_vila_socorro_trechos.json").read_bytes()))
    cover = DATA.parents[1] / "econexao-app/assets/images/vila-socorro-1.png"
    image = MediaProcessor().process(cover.read_bytes())
    require(
        image.source_checksum_sha256
        == "283faf8041fe8feec5e4ffd36053f15fe54317c38e79524001bbae229889cd30",
        "Capa divergente.",
    )
    report: dict[str, Any] = {
        "status": "draft",
        "origins": list(legs),
        "derivatives": sorted(image.derivatives),
        "blockers": ["transferência fluvial", "revisão do catálogo"],
    }
    if not env_file:
        return report
    env = {k: v for k, v in dotenv_values(env_file, interpolate=False).items() if v is not None}
    validate_environment_config(env)
    lines = [
        {
            "code": code,
            "geometry": {
                "type": "MultiLineString",
                "coordinates": [
                    leg.geojson["coordinates"] for leg in trip if leg.mode == "road" and leg.geojson
                ],
            },
        }
        for code, trip in legs.items()
    ]
    db = create_async_engine(
        normalize_database_url(env["DATABASE_URL"]), hide_parameters=True, poolclass=NullPool
    )
    try:
        async with db.begin() as conn:
            await conn.execute(text("SET TRANSACTION READ ONLY"))
            region = (
                await conn.execute(
                    text(
                        "SELECT id FROM app_private.regions "
                        "WHERE slug='santarem-belterra' AND is_active"
                    )
                )
            ).scalar_one()
            rows = await conn.execute(
                text(CORRIDORS), {"snapshots": json.dumps(lines), "region_id": region}
            )
            groups: dict[str, set[Any]] = {code: set() for code in legs}
            for row in rows.mappings():
                if row["code"] and row["in_scope"]:
                    groups[row["code"]].add(row["id"])
            report["eligible"] = len(set().union(*groups.values()))
            report["per_origin"] = {k: len(v) for k, v in groups.items()}
    finally:
        await db.dispose()
    return report


if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--env-file", type=Path)
    try:
        print(json.dumps(asyncio.run(inspect(parser.parse_args().env_file))))
    except Exception as exc:
        sys.exit(f"VILA_PREFLIGHT_ERROR={type(exc).__name__}")

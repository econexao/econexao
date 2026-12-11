"""Validate and persist the three separate legs of each Vila Socorro itinerary."""

import argparse
import asyncio
import json
import sys
import uuid
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.envelopes import RouteSegmentSchema
from scripts.tapajos_package import DEPARTURES, Package, digest, prepare, require, validate_lines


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


def validate_trip(route: dict[str, Any], data: dict[str, Any]) -> None:
    # The archived file describes the road legs only. Passenger transfer is a separate
    # editorial decision. Do not unlock a different graph or a supplied ferry line implicitly.
    require(
        data["status"] == "blocked_disconnected_road_legs_only"
        and data["task"] == route["task"] == "ECO-2623"
        and route["origin_codes"] == list(DEPARTURES)[:4]
        and data["terminal"]["osm_node"] == 6662228156
        and data["aninduba"]["osm_node"] == 9039094273
        and data["village"]["osm_node"] == route["destination"]["osm_node"] == 3312655980
        and route["alert"]["source"] in route["sources"]
        and route["alert"]["source"].startswith("https://santarem.pa.gov.br/")
        and "passageiro" in route["alert"]["message"].lower()
        and "troque de transporte" in route["alert"]["message"].lower()
        and "aninduba" in route["alert"]["message"].lower()
        and date.fromisoformat(route["editorial_review"]["date"]) >= date(2026, 12, 11),
        "Ficha ou referência da transferência inválida.",
    )
    for key in ("latitude", "longitude"):
        require(data["village"][key] == route["destination"][key], "Destino divergente.")
    validate_lines(
        {
            **data,
            "route_slug": route["slug"],
            "snapshots": data["approaches"],
            "destination": data["terminal"],
        },
        route["slug"],
    )
    onward = data["onward"]
    require(onward["code"] == "aninduba", "Reembarque incorreto.")
    validate_lines(
        {
            **data,
            "route_slug": route["slug"],
            "snapshots": [onward],
            "destination": data["village"],
        },
        route["slug"],
        departures={"aninduba": [data["aninduba"]["longitude"], data["aninduba"]["latitude"]]},
    )
    itineraries(data)


def road_lines(data: dict[str, Any]) -> list[dict[str, Any]]:
    return [
        {
            "code": code,
            "geometry": {
                "type": "MultiLineString",
                "coordinates": [
                    leg.geojson["coordinates"] for leg in trip if leg.mode == "road" and leg.geojson
                ],
            },
        }
        for code, trip in itineraries(data).items()
    ]


INSERT_LEG = text("""
    INSERT INTO app_private.route_itinerary_segments
        (route_origin_id, position, mode, start_name, end_name, geometry,
         distance_m, duration_s, source_reference, source_collected_at)
    VALUES (:origin, :position, :mode, :start_name, :end_name,
            extensions.ST_SetSRID(extensions.ST_GeomFromGeoJSON(CAST(:line AS text)),4326)
              ::extensions.geography,
            :distance_m, :duration_s, :reference, :collected)
""")


async def insert_trip(db: AsyncSession, package: Package, code: str, origin_id: uuid.UUID) -> None:
    legs = itineraries(package.osrm)[code]
    source = package.osrm["map_data"]
    for position, leg in enumerate(legs, 1):
        crossing = leg.mode == "ferry"
        await db.execute(
            INSERT_LEG,
            {
                "origin": origin_id,
                "position": position,
                "mode": leg.mode,
                "start_name": leg.start_name,
                "end_name": leg.end_name,
                "line": json.dumps(leg.geojson) if leg.geojson else None,
                "distance_m": leg.distance_m,
                "duration_s": leg.duration_s,
                "reference": package.route["alert"]["source"]
                if crossing
                else source["download_url"],
                "collected": datetime.now(UTC)
                if crossing
                else datetime.fromisoformat(source["source_timestamp"]),
            },
        )


async def inspect(env_file: Path | None) -> dict[str, Any]:
    package = prepare("vila_socorro")
    report: dict[str, Any] = {
        "status": "draft" if package.blockers else "ready",
        "origins": list(itineraries(package.osrm)),
        "derivatives": sorted(package.image.derivatives) if package.image else [],
        "segments_per_origin": 3,
        "blockers": package.blockers,
    }
    if env_file:
        from scripts.tapajos_staging import run

        remote = await run("vila_socorro", env_file)
        report.update({k: v for k, v in remote.items() if k != "origins"})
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

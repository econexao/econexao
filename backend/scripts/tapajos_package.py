"""Local validation of fixed road routes. No database or network access."""

import hashlib
import json
import math
import uuid
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any

from app.services.media_processor import MediaProcessor, ProcessedImage

DATA = Path(__file__).resolve().parents[2] / "docs" / "data"
DESTINATIONS = {"ponta_de_pedras": "Santarém", "aramanai": "Belterra", "vila_socorro": "Santarém"}
DEPARTURES = {
    "porto": [-54.701835, -2.428482],
    "aeroporto": [-54.785830, -2.424780],
    "rodoviaria": [-54.730652, -2.443185],
    "parque_da_cidade": [-54.7186173, -2.4344319],
    "praca_brasil_belterra": [-54.9375165, -2.6363354],
}


def digest(value: Any) -> str:
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
    ).hexdigest()


def require(condition: bool, reason: str) -> None:
    if not condition:
        raise ValueError(reason)


@dataclass(frozen=True)
class Package:
    route: dict[str, Any]
    osrm: dict[str, Any]
    image: ProcessedImage | None
    reviewed: frozenset[str]
    blockers: list[str]

    @property
    def id(self) -> uuid.UUID:
        slug = self.route["slug"].removeprefix("rota-")
        return uuid.uuid5(uuid.NAMESPACE_URL, f"https://econexao.app/rota/{slug}")

    @property
    def sha(self) -> str:
        return digest([self.route, self.osrm])

    @property
    def snapshots(self) -> list[dict[str, Any]]:
        if self.multimodal:
            return list(self.osrm["approaches"])
        return list(self.osrm.get("snapshots", []))

    @property
    def multimodal(self) -> bool:
        return bool(self.route["slug"] == "rota-vila-socorro")


def validate_lines(
    package: dict[str, Any], slug: str, *, departures: dict[str, list[float]] | None = None
) -> None:
    engine, source = package["engine"], package["map_data"]
    require(
        package["route_slug"] == slug
        and package["coordinate_system"] == "EPSG:4326"
        and engine["provider"] == "OSRM local"
        and engine["profile"] == "car.lua"
        and "ferry" in engine["exclude"]
        and source["license"] == "ODbL-1.0"
        and "OpenStreetMap" in source["attribution"]
        and datetime.fromisoformat(source["source_timestamp"]).tzinfo is not None,
        "Procedência do roteiro inválida.",
    )
    starts = departures or DEPARTURES
    codes = list(starts)[: 5 if slug == "rota-aramanai" else 4]
    rows = package["snapshots"]
    require([row["code"] for row in rows] == codes, "Origens incompletas ou fora de ordem.")
    dest = package["destination"]
    requested_end = [dest["longitude"], dest["latitude"]]
    ends = set()
    for row in rows:
        geom = row["geometry"]
        coords = geom["coordinates"]
        require(
            set(geom) == {"type", "coordinates"}
            and geom["type"] == "LineString"
            and len(coords) >= 2
            and all(-180 <= x <= 180 and -90 <= y <= 90 for x, y in coords)
            and coords[0] != coords[-1]
            and digest(geom) == row["geometry_sha256"],
            "LineString ou hash inválido.",
        )
        xs, ys = zip(*coords, strict=True)
        require(
            row["bounds"]
            == {"min_lon": min(xs), "max_lon": max(xs), "min_lat": min(ys), "max_lat": max(ys)}
            and row["modes"] == ["driving"]
            and row["requested"] == [starts[row["code"]], requested_end]
            and row["name"].strip()
            and all(
                math.isfinite(row[k]) and round(row[k]) > 0 for k in ("distance_m", "duration_s")
            ),
            "Acesso, modo, métricas ou limites inválidos.",
        )
        for point, waypoint in zip((coords[0], coords[-1]), row["waypoints"], strict=True):
            require(math.dist(point, waypoint["location"]) <= 0.00002, "Extremo fora da via.")
        ends.add(tuple(coords[-1]))
    require(len(ends) == 1, "Destinos divergentes.")


def prepare(destination: str) -> Package:
    city = DESTINATIONS[destination]
    slug = "rota-" + destination.replace("_", "-")
    base = DATA / f"tapajos_{destination}"
    route = json.loads(base.with_suffix(".json").read_bytes())
    require(
        route["slug"] == slug
        and route["city"] == city
        and route["state_code"] == "PA"
        and route["region_slug"] == "santarem-belterra",
        "Identidade incorreta.",
    )
    blockers: list[str] = []
    if route.get("access_verified") is not True:
        blockers.append("acesso não confirmado")
    if not all((route.get(k) or "").strip() for k in ("title", "summary", "road_access")):
        blockers.append("ficha incompleta")
    require(len(route.get("road_access") or "") <= 100, "Acesso excede o limite do banco.")
    if alert := route.get("alert"):
        require(all(alert[k].strip() for k in ("title", "message", "source")), "Aviso incompleto.")
    multi = destination == "vila_socorro"
    path = base.with_name(base.name + ("_trechos.json" if multi else "_osrm.json"))
    osrm = json.loads(path.read_bytes()) if path.exists() else {}
    if multi:
        from scripts.tapajos_vila_socorro import validate_trip

        validate_trip(route, osrm)
    elif osrm:
        validate_lines(osrm, slug)
        require(
            route["origin_codes"] == [s["code"] for s in osrm["snapshots"]]
            and route["destination"] == osrm["destination"],
            "Ficha e pacote de geometrias divergentes.",
        )
    if not multi and osrm.get("status") != "approved":
        blockers.append("geometrias ausentes ou provisórias")
    ids = route.get("reviewed_actor_ids") or []
    reviewed = frozenset(str(uuid.UUID(actor)) for actor in ids)
    require(isinstance(route.get("reuse_public_pindobal", False), bool), "Opção inválida.")
    require(len(reviewed) == len(ids), "Revisões duplicadas.")
    if not reviewed:
        blockers.append("catálogo sem vínculos revisados")
    image = None
    cover = route.get("cover") or {}
    if all(
        (cover.get(k) or "").strip()
        for k in ("path", "sha256", "alt_text", "credit", "license_code")
    ):
        root = DATA.parents[1]
        cover_path = (root / cover["path"]).resolve()
        require(cover_path.is_relative_to(root), "Capa fora do projeto.")
        image = MediaProcessor().process(cover_path.read_bytes())
        require(image.source_checksum_sha256 == cover["sha256"], "Capa divergente.")
    else:
        blockers.append("capa, licença ou crédito pendente")
    return Package(route, osrm, image, reviewed, blockers)

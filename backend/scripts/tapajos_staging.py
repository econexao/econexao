"""Inspect, publish or deactivate a single approved road route in staging."""

import argparse
import asyncio
import hashlib
import json
import os
import sys
import uuid
from collections.abc import Iterable, Mapping
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import httpx
from dotenv import dotenv_values
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.pool import NullPool

from app.ingestion.staging_promotion_runner import (
    assert_interactive_terminal,
    normalize_database_url,
    staging_atomic_lock_transaction,
    validate_environment_config,
    validate_target_project_ref,
)
from app.models.domain import (
    ExternalSource,
    IngestionRun,
    MediaAsset,
    Region,
    Route,
    RouteActor,
    RouteAlert,
    RouteGeometry,
    RouteOrigin,
)
from scripts.tapajos_package import DESTINATIONS, Package, digest, prepare, require
from scripts.tapajos_vila_socorro import insert_trip, road_lines

CORRIDORS = Path(__file__).with_name("tapajos_corridors.sql").read_text(encoding="utf8")


def forecast(
    package: Package, rows: Iterable[Mapping[str, Any]], *, review_ids: bool = False
) -> tuple[dict[str, Any], dict[str, Any]]:
    counts = {
        s["code"]: {"candidates": 0, "eligible": 0, "published": 0, "links": 0}
        for s in package.snapshots
    }
    links: dict[str, Any] = {}
    review: dict[str, Any] = {}
    legacy = set()
    candidates = set()
    reuse = package.route.get("reuse_public_pindobal") is True
    regional, missing, eligible = set(), set(), set()
    for row in rows:
        actor = str(row["id"])
        regional.add(actor)
        if not row["located"]:
            missing.add(actor)
        code = row["code"]
        if code is None:
            continue
        counts[code]["candidates"] += 1
        if not row["in_scope"]:
            continue
        eligible.add(actor)
        if row["pindobal"]:
            legacy.add(actor)
        reusable = bool(
            row["pindobal"]
            and row["status"] is None
            and not row["ambiguous"]
            and row["type_slug"]
            and row["type_slug"] != "comercio_eventos"
        )
        if reusable:
            candidates.add(actor)
        if review_ids:
            entry = review.setdefault(
                actor,
                {
                    "pindobal": row["pindobal"],
                    "type": row["type_slug"],
                    "status": row["status"],
                    "legacy_candidate": reusable,
                    "origins": [],
                },
            )
            entry["origins"].append(code)
        counts[code]["eligible"] += 1
        if row["published"]:
            counts[code]["published"] += 1
        if not (reusable if reuse else row["published"]):
            continue
        if actor not in package.reviewed:
            continue
        counts[code]["links"] += 1
        link = links.setdefault(
            actor,
            {
                "flags": {},
                "distance": row["distance"],
                "version": row["version"],
                "revision": str(row["revision"]),
                "type": row["type_slug"],
            },
        )
        link["flags"][code] = True
        link["distance"] = min(link["distance"], row["distance"])
    blockers = list(package.blockers)
    rejected = len(package.reviewed.difference(links))
    if rejected or not links:
        blockers.append("revisão sem correspondência pública no corredor")
    return {
        **({"review": review} if review_ids else {}),
        "linked_to_pindobal": len(legacy),
        "legacy_candidates": len(candidates),
        "reuse_public_pindobal": reuse,
        "regional": len(regional),
        "without_location": len(missing),
        "per_origin": counts,
        "eligible": len(eligible),
        "actor_links": len(links),
        "rejected_reviews": rejected,
        "blockers": blockers,
    }, links


async def _state(db: AsyncSession, route_id: uuid.UUID, *, lock: bool) -> str:
    # Hash the complete rows, including curation, publication timestamps and extra origins.
    filters = {
        "routes": "id = :id",
        "route_origins": "route_id = :id",
        "route_geometries": (
            "route_origin_id IN (SELECT id FROM app_private.route_origins WHERE route_id = :id)"
        ),
        "route_alerts": "route_id = :id",
        "route_actors": "route_id = :id",
        "media_assets": "owner_type = 'route' AND owner_id = :id",
        "editorial_resource_states": """(resource_type = 'route' AND resource_id = :id)
            OR (resource_type = 'origin' AND resource_id IN (
                SELECT id FROM app_private.route_origins WHERE route_id = :id))
            OR (resource_type = 'media' AND resource_id IN (
                SELECT id FROM app_private.media_assets WHERE owner_id = :id))""",
    }
    if route_id == uuid.uuid5(uuid.NAMESPACE_URL, "https://econexao.app/rota/vila-socorro"):
        filters["route_itinerary_segments"] = filters["route_geometries"]
    state = {}
    for table, where in filters.items():
        sql = f"SELECT to_jsonb(t) FROM app_private.{table} t WHERE {where} ORDER BY t.id"
        rows = await db.scalars(text(sql + (" FOR UPDATE" if lock else "")), {"id": route_id})
        state[table] = list(rows)
    return digest(state) if any(state.values()) else ""


def check_receipt(
    package: Package, ref: str, route: Route, receipt: IngestionRun, actual: str
) -> None:
    require(
        route.id == package.id
        and route.slug == package.route["slug"]
        and route.deleted_at is None
        and route.status in ("active", "archived")
        and receipt.status == "completed"
        and receipt.parameters["target"] == ref
        and receipt.parameters["package"] == package.sha
        and receipt.parameters["state"] == actual,
        "Identidade, pacote ou estado alterado após a carga.",
    )


async def _upload(package: Package, ref: str, key: str) -> dict[str, Any]:
    ref = validate_target_project_ref(ref)
    image = package.image
    if not image or not key:
        raise ValueError("Capa ou credencial ausente.")
    media_id = uuid.uuid5(package.id, "cover")
    headers = {"apikey": key}
    if not key.startswith("sb_secret_"):
        headers["Authorization"] = f"Bearer {key}"
    result = {}
    async with httpx.AsyncClient(timeout=20, follow_redirects=False) as client:
        for name, variant in image.derivatives.items():
            prefix = f"editorial-media/route/{package.id}/{media_id}"
            path = f"{prefix}/{name}-{variant.checksum_sha256}.webp"
            url = f"https://{ref}.supabase.co/storage/v1/object/{path}"
            response = await client.post(
                url,
                content=variant.content,
                headers={**headers, "Content-Type": variant.mime_type, "x-upsert": "false"},
            )
            require(response.status_code in (200, 201, 400, 409), "Envio da mídia recusado.")
            stored = await client.get(url, headers=headers)
            require(
                stored.status_code == 200
                and hashlib.sha256(stored.content).hexdigest() == variant.checksum_sha256,
                "Falha de integridade no Storage.",
            )
            result[name] = {
                "storage_key": path,
                "checksum_sha256": variant.checksum_sha256,
                "width_px": variant.width,
                "height_px": variant.height,
                "mime_type": variant.mime_type,
            }
    return result


async def _insert(
    db: AsyncSession,
    package: Package,
    region_id: uuid.UUID,
    links: dict[str, Any],
    variants: dict[str, Any],
) -> None:
    from app.repositories.workflow_admin import WorkflowAdminRepository

    fields = package.route
    route = Route(
        id=package.id,
        region_id=region_id,
        state_code="PA",
        status="draft",
        **{k: fields[k] for k in ("slug", "city", "title", "summary", "road_access")},
    )
    db.add(route)
    await db.flush()
    for position, row in enumerate(package.snapshots, 1):
        points = row["geometry"]["coordinates"]
        origin_id = uuid.uuid5(package.id, row["code"])
        metrics = (
            {} if package.multimodal else {k: round(row[k]) for k in ("distance_m", "duration_s")}
        )
        db.add(
            RouteOrigin(
                id=origin_id,
                route_id=package.id,
                code=row["code"],
                name=row["name"],
                location=f"SRID=4326;POINT({points[0][0]} {points[0][1]})",
                sort_order=position,
                **metrics,
            )
        )
        await db.flush()
        if package.multimodal:
            await insert_trip(db, package, row["code"], origin_id)
            continue
        line = ",".join(f"{x} {y}" for x, y in points)
        db.add(
            RouteGeometry(
                route_origin_id=origin_id,
                provider="osrm-snapshot",
                bounds=row["bounds"],
                geometry=f"SRID=4326;LINESTRING({line})",
                source_hash=row["geometry_sha256"],
                source_collected_at=datetime.fromisoformat(
                    package.osrm["map_data"]["source_timestamp"]
                ),
                **metrics,
            )
        )
    for actor, item in links.items():
        db.add(
            RouteActor(
                route_id=route.id,
                actor_id=uuid.UUID(actor),
                distance_to_route_m=item["distance"],
                origin_flags=item["flags"],
            )
        )
    if alert := fields.get("alert"):
        db.add(
            RouteAlert(
                route_id=route.id,
                title=alert["title"],
                message=alert["message"],
                source="Prefeitura de Santarém" if package.multimodal else alert["source"],
                severity="info",
                is_active=True,
            )
        )
    media_id = uuid.uuid5(route.id, "cover")
    db.add(
        MediaAsset(
            id=media_id,
            owner_id=route.id,
            owner_type="route",
            derivatives=variants,
            processed_at=datetime.now(UTC),
            processing_status="ready",
            **variants["hero"],
            **{k: fields["cover"][k] for k in ("alt_text", "credit", "license_code")},
        )
    )
    await db.flush()
    route.cover_media_id = media_id
    await db.flush()
    ready, _, _, _ = await WorkflowAdminRepository(db).get_publish_guard_status("route", route.id)
    require(ready, "Publish Guard recusou a rota.")
    route.status = "active"
    await db.flush()


async def _inspect(
    db: AsyncSession, package: Package, ref: str, *, lock: bool, review_ids: bool = False
) -> tuple[dict[str, Any], dict[str, Any], uuid.UUID, Route | None]:
    await db.execute(text("SET LOCAL TIME ZONE 'UTC'"))
    region_id = (
        await db.scalars(
            select(Region.id).where(Region.slug == "santarem-belterra", Region.is_active.is_(True))
        )
    ).one()
    query = select(Route).where((Route.id == package.id) | (Route.slug == package.route["slug"]))
    route = (await db.scalars(query.with_for_update() if lock else query)).one_or_none()
    initial = await db.get(IngestionRun, uuid.uuid5(package.id, "activate"))
    archived = await db.get(IngestionRun, uuid.uuid5(package.id, "archive"))
    if route:
        require(region_id == route.region_id, "Região incorreta.")
        receipt = archived or initial
        if not initial or not receipt or bool(archived) != (route.status == "archived"):
            raise ValueError("Conflito de identidade.")
        check_receipt(package, ref, route, receipt, await _state(db, package.id, lock=lock))
        return (
            {
                "status": route.status,
                "approval": initial.parameters["approval"],
                "stats": initial.stats,
            },
            {},
            region_id,
            route,
        )
    require(not initial and not archived, "Recibo sem rota.")
    migration_missing = package.multimodal and not await db.scalar(
        text("SELECT to_regclass('app_private.route_itinerary_segments') IS NOT NULL")
    )
    if not migration_missing:
        require(not await _state(db, package.id, lock=lock), "Dados órfãos ou edição preexistente.")
    require(await db.get(MediaAsset, uuid.uuid5(package.id, "cover")) is None, "Mídia existente.")
    rows = await db.execute(
        text(CORRIDORS),
        {
            "snapshots": json.dumps(
                road_lines(package.osrm) if package.multimodal else package.snapshots
            ),
            "region_id": region_id,
        },
    )
    report, links = forecast(package, (dict(r) for r in rows.mappings()), review_ids=review_ids)
    if migration_missing:
        report["blockers"].append("migration de itinerários ausente")
    report["status"] = "blocked" if report["blockers"] else "ready"
    if not report["blockers"]:
        if not package.image:
            raise ValueError("Capa obrigatória.")
        derivatives = {k: v.checksum_sha256 for k, v in package.image.derivatives.items()}
        origins = {s["code"]: str(uuid.uuid5(package.id, s["code"])) for s in package.snapshots}
        report["approval"] = digest(
            [
                package.sha,
                ref,
                str(region_id),
                str(package.id),
                origins,
                links,
                len(links),
                report["per_origin"],
                derivatives,
            ]
        )
    return report, links, region_id, None


async def run(
    destination: str,
    env_file: Path | None,
    apply: str | None = None,
    revert: str | None = None,
    *,
    review_ids: bool = False,
) -> dict[str, Any]:
    package = prepare(destination)
    write = apply is not None or revert is not None
    require(not review_ids or (not write and env_file is not None), "Somente no preflight.")
    require(apply is None or revert is None, "Operações incompatíveis.")
    if not env_file:
        require(not write, "Informe o ambiente.")
        return {"status": "local", "blockers": package.blockers, "origins": len(package.snapshots)}
    env = {k: v for k, v in dotenv_values(env_file, interpolate=False).items() if v is not None}
    ref = validate_environment_config(env)
    approval = apply or revert
    if write:
        require(bool(approval) and len(str(approval)) == 64, "SHA obrigatório.")
        if revert:
            assert_interactive_terminal()
        if apply:
            from app.core.config import settings

            require(
                validate_environment_config(
                    {
                        "APP_ENV": settings.APP_ENV,
                        "SUPABASE_URL": settings.SUPABASE_URL,
                        "DATABASE_URL": settings.DATABASE_URL.get_secret_value(),
                    }
                )
                == ref,
                "Configuração da aplicação incompatível.",
            )
    engine = create_async_engine(
        normalize_database_url(env["DATABASE_URL"]),
        hide_parameters=True,
        poolclass=NullPool,
        isolation_level="SERIALIZABLE" if write else "REPEATABLE READ",
    )
    try:
        async with AsyncSession(engine) as db, db.begin():
            await db.execute(text("SET TRANSACTION READ ONLY"))
            report, _, _, _ = await _inspect(db, package, ref, lock=False, review_ids=review_ids)
        if not write:
            return report
        require(report.get("approval") == approval, "Preflight divergente ou bloqueado.")
        desired = "active" if apply else "archived"
        effect = "activate" if apply else "archive"
        if report["status"] == desired:
            return {**report, "changed": False}
        require(report["status"] == ("ready" if apply else "active"), "Transição recusada.")
        if revert:
            confirm = f"{effect} {package.route['slug']} {ref}"
            require(
                input(f"Staging. Digite {confirm} para confirmar: ").strip() == confirm,
                "Operação cancelada.",
            )
        async with AsyncSession(engine) as db, staging_atomic_lock_transaction(db):
            current, links, region_id, route = await _inspect(db, package, ref, lock=True)
            require(report == current, "Estado mudou após o preflight.")
            source_id = (
                await db.scalars(
                    select(ExternalSource.id).where(ExternalSource.slug == "acervo-econexao")
                )
            ).one()
            if apply:
                key = os.getenv("ECONEXAO_STAGING_STORAGE_KEY") or env.get("SUPABASE_SECRET_KEY")
                variants = await _upload(package, ref, key or "")
                await _insert(db, package, region_id, links, variants)
            elif route is not None:
                route.status = "archived"
                await db.flush()
            db.add(
                IngestionRun(
                    id=uuid.uuid5(package.id, effect),
                    source_id=source_id,
                    status="completed",
                    parameters={
                        "target": ref,
                        "channel": "operator_cli",
                        "operator": await db.scalar(text("SELECT current_user")),
                        "action": effect,
                        "route_id": str(package.id),
                        "package": package.sha,
                        "approval": approval,
                        "state": await _state(db, package.id, lock=True),
                    },
                    stats=report if apply else {"archived": 1},
                    finished_at=datetime.now(UTC),
                )
            )
            await db.flush()
            checked, _, _, _ = await _inspect(db, package, ref, lock=True)
            require(checked["status"] == desired, "Estado final inesperado.")
        return {**checked, "changed": True}
    finally:
        await engine.dispose()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", choices=DESTINATIONS)
    parser.add_argument("--env-file", type=Path)
    parser.add_argument("--review-ids", action="store_true", help="Listar UUIDs para revisão.")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--apply", metavar="SHA")
    modes.add_argument("--revert", metavar="SHA")
    args = parser.parse_args()
    try:
        report = asyncio.run(
            run(
                args.destination, args.env_file, args.apply, args.revert, review_ids=args.review_ids
            )
        )
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 2 if report.get("blockers") else 0
    except Exception as exc:
        print(f"TAPAJOS_ERROR={type(exc).__name__}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    raise SystemExit(main())

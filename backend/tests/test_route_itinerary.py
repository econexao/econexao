from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from app.services.territorial import TerritorialService
from scripts.tapajos_vila_socorro import inspect


async def test_vila_socorro_package_has_four_complete_passenger_itineraries():
    report = await inspect(None)
    assert report["status"] == "ready" and not report["blockers"]
    assert report["segments_per_origin"] == 3
    assert report["origins"] == ["porto", "aeroporto", "rodoviaria", "parque_da_cidade"]
    assert report["derivatives"] == ["card", "hero", "thumb"]


@pytest.mark.parametrize("crossing", [None, [[-54.7, -2.4], [-55, -2.3]]])
async def test_ferry_never_contributes_to_road_corridor(crossing):
    route_id, origin_id = uuid4(), uuid4()
    service = TerritorialService(AsyncMock())
    repo = AsyncMock()
    service.repo = repo
    repo.get_route_by_id.return_value = SimpleNamespace(
        slug="rota-vila-socorro", region_id=uuid4(), origins=[]
    )
    roads = [[[-54.6, -2.5], [-54.7, -2.4]], [[-55, -2.3], [-55.1, -2.25]]]
    rows = [
        dict(
            id=uuid4(),
            route_origin_id=origin_id,
            position=i,
            mode="ferry" if i == 2 else "road",
            start_name=str(i),
            end_name=str(i + 1),
            geojson={"type": "LineString", "coordinates": coords} if coords else None,
        )
        for i, coords in enumerate([roads[0], crossing, roads[1]], 1)
    ]
    repo.get_itinerary_segments.return_value = rows
    repo.origin_belongs_to_route.return_value = True
    repo.find_route_corridor_actors.return_value = []
    repo.list_region_essential_actors.return_value = []
    repo.get_region_bounds.return_value = None
    repo.get_buffered_route_bounds.return_value = None
    result = await service.get_route_map_payload(route_id, origin_id)
    detail = await service.get_route_geometry(route_id, origin_id)
    assert result.data.geometry == detail.data
    assert result.data.selected_origin_id == origin_id
    assert detail.data.geojson is None and detail.data.duration_s is None
    assert [s.mode for s in detail.data.segments] == ["road", "ferry", "road"]
    assert repo.find_route_corridor_actors.await_args.kwargs["geojson_geom"] == {
        "type": "MultiLineString",
        "coordinates": roads,
    }
    assert len(repo.get_buffered_route_bounds.await_args.args[0]["coordinates"]) == (
        3 if crossing else 2
    )
    rows[1]["start_name"] = "outra rampa"
    assert await service.get_route_map_payload(route_id, origin_id) is None
    rows.pop(1)
    assert await service.get_route_geometry(route_id, origin_id) is None
    repo.get_route_geometry.assert_not_awaited()

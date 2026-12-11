-- Fixed road/ferry/road itinerary. Never join the ramps by an inferred straight line.
CREATE TABLE app_private.route_itinerary_segments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    route_origin_id uuid NOT NULL REFERENCES app_private.route_origins(id) ON DELETE CASCADE,
    position smallint NOT NULL CHECK (position BETWEEN 1 AND 3),
    mode text NOT NULL CHECK (mode = CASE WHEN position = 2 THEN 'ferry' ELSE 'road' END),
    start_name text NOT NULL CHECK (btrim(start_name) <> ''),
    end_name text NOT NULL CHECK (btrim(end_name) <> ''),
    geometry extensions.geography(LineString,4326),
    distance_m integer CHECK (distance_m >= 0),
    duration_s integer CHECK (duration_s >= 0),
    source_reference text NOT NULL CHECK (btrim(source_reference) <> ''),
    source_collected_at timestamptz NOT NULL,
    UNIQUE (route_origin_id, position),
    CHECK (mode = 'ferry' OR geometry IS NOT NULL),
    CHECK (geometry IS NULL OR (
        extensions.st_npoints(geometry::extensions.geometry) >= 2
        AND extensions.st_length(geometry) > 0
    ))
);
ALTER TABLE app_private.route_itinerary_segments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.route_itinerary_segments FROM PUBLIC, anon, authenticated;

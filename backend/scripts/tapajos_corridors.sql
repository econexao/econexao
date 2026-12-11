-- Use the same simplification as the public fixed map before measuring geography.
WITH lines AS MATERIALIZED (
    SELECT code, (CASE WHEN geometry->>'type' = 'MultiLineString' THEN
        extensions.ST_SetSRID(extensions.ST_GeomFromGeoJSON(geometry::text), 4326)
    ELSE extensions.ST_SimplifyPreserveTopology(
        extensions.ST_SetSRID(extensions.ST_GeomFromGeoJSON(geometry::text), 4326),
        0.0001
    ) END)::extensions.geography AS line
    FROM jsonb_to_recordset(CAST(:snapshots AS jsonb)) AS s(code text, geometry jsonb)
), regional AS MATERIALIZED (
    SELECT a.id, a.location, a.updated_at, e.version, e.status, t.slug AS type_slug,
           EXISTS (
               SELECT 1 FROM app_private.route_actors ra
               JOIN app_private.routes r ON r.id = ra.route_id
               JOIN app_private.route_origins o ON o.route_id = r.id
               WHERE ra.actor_id = a.id AND ra.archived_at IS NULL
                 AND ra.origin_flags -> o.code = 'true'::jsonb
                 AND r.slug = 'rota-pindobal' AND r.region_id = a.region_id
                 AND r.deleted_at IS NULL AND r.status IN ('active', 'published')
           ) AS pindobal,
           EXISTS (
               SELECT 1 FROM app_private.reconciliation_candidates rc
               WHERE a.id IN (rc.actor_id_a, rc.actor_id_b)
                 AND rc.status NOT IN ('rejected', 'dismissed')
           ) AS ambiguous,
           c.spatial_scope IN ('route_corridor', 'both') AND
           (a.type_id IS NULL OR (t.category_id = a.category_id AND
               t.spatial_scope IN ('route_corridor', 'both'))) AS in_scope
    FROM app_private.actors a
    JOIN app_private.actor_categories c ON c.id = a.category_id
    LEFT JOIN app_private.actor_types t ON t.id = a.type_id
    LEFT JOIN app_private.editorial_resource_states e
        ON e.resource_id = a.id AND e.resource_type = 'actor'
    WHERE a.region_id = :region_id AND a.deleted_at IS NULL
)
SELECT a.id, a.location IS NOT NULL AS located, a.in_scope, a.pindobal, a.type_slug, a.status,
       a.ambiguous,
       a.status = 'published' AS published, a.version,
       extract(epoch FROM a.updated_at) AS revision,
       l.code, extensions.ST_Distance(a.location, l.line) AS distance
FROM regional a
LEFT JOIN lines l ON extensions.ST_DWithin(a.location, l.line, 1000)
ORDER BY a.id, l.code

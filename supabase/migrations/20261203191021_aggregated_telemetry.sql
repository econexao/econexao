-- ECO-2004 / ECO-1904: private daily aggregates with automatic retention.
CREATE TABLE app_private.telemetry_http_daily (
    day date NOT NULL,
    operation text NOT NULL CHECK (char_length(operation) BETWEEN 1 AND 180),
    status_class smallint NOT NULL CHECK (status_class IN (2, 3, 4, 5, 429)),
    latency_bucket_ms integer NOT NULL CHECK (
        latency_bucket_ms IN (10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 30000, 60000)
    ),
    count bigint NOT NULL CHECK (count > 0),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (day, operation, status_class, latency_bucket_ms)
);

CREATE TABLE app_private.telemetry_usage_daily (
    day date NOT NULL,
    event_type text NOT NULL,
    platform text NOT NULL CHECK (platform IN ('web', 'android')),
    route_id text NOT NULL,
    count bigint NOT NULL CHECK (count > 0),
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (day, event_type, platform, route_id),
    CHECK (
        (event_type IN ('route_detail_opened', 'route_map_loaded')
            AND route_id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
        OR (event_type IN ('contact_phone_clicked', 'contact_website_clicked', 'contact_map_clicked')
            AND route_id = '')
    )
);

ALTER TABLE app_private.telemetry_http_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_private.telemetry_usage_daily ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON app_private.telemetry_http_daily, app_private.telemetry_usage_daily
    FROM PUBLIC, anon, authenticated;

INSERT INTO app_private.editorial_role_capabilities (role, capability)
VALUES ('admin', 'telemetry.read') ON CONFLICT DO NOTHING;

CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule(
    'econexao-purge-aggregated-telemetry',
    '15 3 * * *',
    $purge$
        DELETE FROM app_private.telemetry_http_daily
        WHERE day < (now() AT TIME ZONE 'UTC')::date - 89;
        DELETE FROM app_private.telemetry_usage_daily
        WHERE day < (now() AT TIME ZONE 'UTC')::date - 89;
    $purge$
);

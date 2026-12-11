// Run only against a disposable in-memory PostGIS. Supply a temporary dependency directory.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const require = createRequire(resolve(process.argv[2], 'package.json'));
const { PGlite } = require('@electric-sql/pglite');
const { postgis } = require('@electric-sql/pglite-postgis');
const db = new PGlite({ extensions: { postgis } });
const read = name => readFile(new URL(name, import.meta.url), 'utf8');
const [sql, ...packages] = await Promise.all([
  read('tapajos_corridors.sql'),
  ...['ponta_de_pedras', 'aramanai'].map(name =>
    read('../../docs/data/tapajos_' + name + '_osrm.json').then(JSON.parse)),
]);
const query = sql.replaceAll(':snapshots', '$1').replaceAll(':region_id', '$2');
const simulate = async snapshots => (await db.query(query, [JSON.stringify(snapshots), 1])).rows;

try {
  await db.exec(`
    CREATE SCHEMA extensions;
    CREATE EXTENSION postgis WITH SCHEMA extensions;
    CREATE SCHEMA app_private;
    SET search_path TO app_private, extensions, public;
    CREATE TABLE actors (
      id int PRIMARY KEY, location geography(Point,4326), category_id int DEFAULT 1,
      type_id int DEFAULT 1, region_id int DEFAULT 1, deleted_at timestamptz,
      updated_at timestamptz DEFAULT now()
    );
    CREATE TABLE actor_categories(id int, spatial_scope text);
    CREATE TABLE actor_types(id int, category_id int, spatial_scope text, slug text);
    CREATE TABLE editorial_resource_states(resource_id int, resource_type text, version int, status text);
    CREATE TABLE routes(id int, slug text, region_id int, deleted_at timestamptz, status text);
    CREATE TABLE route_actors(route_id int, actor_id int, archived_at timestamptz,
                              origin_flags jsonb DEFAULT '{"porto":true}');
    CREATE TABLE route_origins(route_id int, code text, id uuid PRIMARY KEY DEFAULT gen_random_uuid());
    INSERT INTO route_origins VALUES (1,'porto');
    CREATE TABLE reconciliation_candidates(actor_id_a int, actor_id_b int, status text);
    INSERT INTO reconciliation_candidates VALUES (1000,1001,'pending');
    INSERT INTO routes VALUES (1,'rota-pindobal',1,NULL,'active');
    INSERT INTO actor_categories VALUES (1,'both');
    INSERT INTO actor_types VALUES (1,1,'route_corridor','pousada_hotel'),(2,1,'citywide_essential','city');
    INSERT INTO actors(id,location)
      SELECT n, ST_Project('POINT(0 0)'::geography,n,0) FROM generate_series(999,1001) n;
    INSERT INTO actors(id,location,region_id,type_id) VALUES
      (1,NULL,1,1), (2,'POINT(0 0)',2,1), (3,'POINT(0 0)',1,2), (4,'POINT(0 0)',1,1);
    UPDATE actors SET deleted_at=now() WHERE id=4;
    INSERT INTO editorial_resource_states VALUES (999,'actor',1,'published');
    INSERT INTO route_actors VALUES (1,999,NULL), (1,1000,now());
  `);
  const synthetic = [{ code:'porto', geometry:{ type:'LineString', coordinates:[[-1,0],[1,0]] } }];
  const result = await simulate(synthetic);
  assert.deepEqual(result.filter(r => r.code && r.in_scope).map(r => r.id), [999,1000]);
  assert.equal(result.find(r => r.id === 999).published, true);
  assert.equal(result.find(r => r.id === 999).pindobal, true);
  assert.equal(result.find(r => r.id === 1000).published, null);
  assert.equal(result.find(r => r.id === 1000).pindobal, false);
  assert.equal(result.find(r => r.id === 1000).ambiguous, true);
  assert.equal(result.find(r => r.id === 1001).code, null);
  assert.equal(result.find(r => r.id === 1).located, false);
  assert.ok(!result.some(r => [2,4].includes(r.id)));
  assert.equal(result.find(r => r.id === 3).in_scope, false);

  for (const { snapshots } of packages) {
    const [lon, lat] = snapshots[0].geometry.coordinates.at(-1);
    await db.query('UPDATE actors SET location=ST_Point($1,$2,4326)::geography WHERE id=999',[lon,lat]);
    const actual = await simulate(snapshots);
    assert.deepEqual(actual.filter(r => r.id === 999).map(r => r.code).sort(),
      snapshots.map(r => r.code).sort());
    assert.deepEqual(await simulate(snapshots), actual);
  }
  const [migration, source, vila, guard] = await Promise.all([
    read('../../supabase/migrations/20261211114110_route_itinerary_segments.sql'),
    read('./tapajos_vila_socorro.py'),
    read('../../docs/data/tapajos_vila_socorro_trechos.json').then(JSON.parse),
    read('../app/repositories/workflow_admin.py'),
  ]);
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
  await db.exec(migration);
  const insert = source.split('INSERT_LEG = text("""')[1].split('"""')[0]
    .replace(/(?<!:):[a-z_]+/g, (() => { let i = 0; return () => '$' + ++i; })());
  const complete = guard.split('complete = await self.db.scalar(text("""')[1].split('"""')[0]
    .replaceAll(':route_id', '$1');
  const lines = [];
  for (const approach of vila.approaches) {
    const { rows: [{ id }] } = await db.query(
      'INSERT INTO route_origins(route_id,code) VALUES(2,$1) RETURNING id', [approach.code]);
    const names = [approach.name, 'Terminal na Prainha', 'Porto do Aninduba', 'Vila Socorro'];
    for (const [i, leg] of [approach, null, vila.onward].entries()) {
      await db.query(insert, [
        id, i + 1, leg ? 'road' : 'ferry', names[i], names[i + 1],
        leg ? JSON.stringify(leg.geometry) : null, leg ? Math.round(leg.distance_m) : null,
        leg ? Math.round(leg.duration_s) : null, 'fixture', vila.map_data.source_timestamp,
      ]);
    }
    lines.push({ code: approach.code, geometry: { type:'MultiLineString',
      coordinates: [approach.geometry.coordinates, vila.onward.geometry.coordinates] } });
  }
  assert.equal(Number((await db.query(complete, [2])).rows[0].count), 4);
  const legs = (await db.query('SELECT mode, geometry IS NULL AS absent FROM route_itinerary_segments')).rows;
  assert.equal(legs.length, 12);
  assert.equal(legs.filter(r => r.mode === 'ferry' && r.absent).length, 4);
  await db.exec(`UPDATE actors SET location='POINT(-54.80 -2.30)'::geography WHERE id=999;`);
  assert.equal((await simulate(lines)).find(r => r.id === 999).code, null);
  const [x,y] = vila.onward.geometry.coordinates[1];
  await db.query('UPDATE actors SET location=ST_Point($1,$2,4326)::geography WHERE id=999',[x,y]);
  const onward = (await simulate(lines)).filter(r => r.id === 999);
  assert.equal(onward.length, 4);
  assert.ok(onward.every(r => r.distance === 0));
  await db.exec("UPDATE route_itinerary_segments SET start_name='wrong' WHERE position=2");
  assert.equal(Number((await db.query(complete, [2])).rows[0].count), 0);
  console.log('PASS 999/1000/1001 m, region, archive, 9 roads, 12 Vila segments, guard and ferry gap');
} finally {
  await db.close();
}

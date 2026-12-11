// Run the real migration and repository selection on disposable PostgreSQL/PostGIS.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
const require = createRequire(resolve(process.argv[2], 'package.json'));
const { PGlite } = require('@electric-sql/pglite');
const { postgis } = require('@electric-sql/pglite-postgis');
const db = new PGlite({ extensions: { postgis } });
const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const migration = await read('../../supabase/migrations/20261211114110_route_itinerary_segments.sql');
const repo = await read('../app/repositories/territorial.py');
const sql = repo.split('async def get_itinerary_segments')[1].split('"""')[1]
  .replaceAll(':route_id', '$1').replaceAll(':origin_id', '$2');
const route = '00000000-0000-4000-8000-000000000001';
const origin = '00000000-0000-4000-8000-000000000002';
const table = 'app_private.route_itinerary_segments';
try {
  await db.exec(`
    CREATE SCHEMA extensions;
    CREATE EXTENSION postgis WITH SCHEMA extensions;
    CREATE SCHEMA app_private;
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    GRANT USAGE ON SCHEMA app_private TO anon, authenticated;
    CREATE TABLE app_private.route_origins(id uuid PRIMARY KEY, route_id uuid, sort_order int, name text);
    INSERT INTO app_private.route_origins VALUES ('${origin}', '${route}', 1, 'Porto');
  `);
  await db.exec(migration);
  const insert = `INSERT INTO ${table}
    (route_origin_id,position,mode,start_name,end_name,geometry,source_reference,source_collected_at)
    VALUES ('${origin}',$1,$2,'A','B',$3,'fixture',now())`;
  await assert.rejects(db.query(insert, [1, 'road', null]), /check constraint/);
  await assert.rejects(db.query(insert, [2, 'road', null]), /check constraint/);
  for (const [i, mode, line] of [[1,'road','LINESTRING(0 0,1 1)'],[2,'ferry',null],[3,'road','LINESTRING(2 2,3 3)']]) {
    await db.query(insert, [i, mode, line]);
  }
  await assert.rejects(db.query(insert, [2,'ferry',null]), /duplicate key/);
  const rows = (await db.query(sql,[route,null])).rows;
  assert.deepEqual(rows.map(r=>r.mode), ['road','ferry','road']);
  assert.equal(rows[1].geojson, null);
  assert.equal(rows[2].geojson.type,'LineString');
  assert.equal((await db.query(sql,[route,route])).rows.length,0);
  for (const role of ['anon','authenticated']) {
    await db.exec('SET ROLE ' + role);
    await assert.rejects(db.query('SELECT * FROM ' + table), /permission denied/);
    await assert.rejects(db.query('DELETE FROM ' + table), /permission denied/);
    await db.exec('RESET ROLE');
  }
  console.log('PASS migration, constraints, isolation, GeoJSON and grants');
} finally { await db.close(); }

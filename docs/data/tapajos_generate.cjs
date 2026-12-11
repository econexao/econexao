// Offline editorial snapshots. See tapajos_acessos.md for the graph and review procedure.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { promisify } = require('node:util');
const pilot = require('./praia_do_amor_osrm_previews_2026-12-04.json');
const pindobal = require('./pindobal_osrm_previews_2026-12-04.json');
const origins = [...pilot.snapshots, pindobal.snapshots.find(s => s.code === 'praca_brasil_belterra')];
const hash = value => createHash('sha256').update(value).digest('hex');

async function verifyFile(file, expected) {
  const digest = createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) digest.update(chunk);
  assert.equal(digest.digest('hex'), expected, file);
}

function gap([x, y], [a, b]) {
  const rad = Math.PI / 180;
  return 12742000 * Math.asin(Math.sqrt(Math.sin((b-y)*rad/2)**2 +
    Math.cos(y*rad)*Math.cos(b*rad)*Math.sin((a-x)*rad/2)**2));
}

async function preview(route, origin, destination) {
  const requested = [origin.requested[0], [destination.longitude, destination.latitude]];
  const result = await route({ coordinates: requested, geometries: 'geojson',
    overview: 'full', steps: true, alternatives: false, exclude: ['ferry'] });
  assert.equal(result.routes.length, 1);
  const [trip] = result.routes;
  const { coordinates, type } = trip.geometry;
  const steps = trip.legs.flatMap(leg => leg.steps);
  const modes = [...new Set(steps.map(step => step.mode))];
  assert.deepEqual(modes, ['driving']);
  assert(steps.every(step => !step.classes?.includes('ferry')));
  assert.equal(steps.at(-1).maneuver.type, 'arrive');
  assert.equal(type, 'LineString');
  assert(coordinates.length > 1 && trip.distance > 0 && trip.duration > 0);
  const waypoints = result.waypoints.map(({location, distance, name}) =>
    ({location, snap_distance_m: distance, name}));
  assert.equal(waypoints.length, 2);
  const source_geometry_gap_m = gap(waypoints[0].location, coordinates[0]);
  assert(source_geometry_gap_m < 5 && gap(requested[0], coordinates[0]) < 5);
  assert(gap(requested[1], coordinates.at(-1)) < 1 && gap(waypoints[1].location, coordinates.at(-1)) < 1);
  const x = coordinates.map(p => p[0]), y = coordinates.map(p => p[1]);
  const geometry = {coordinates, type};
  const bounds = {min_lon: Math.min(...x), min_lat: Math.min(...y),
    max_lon: Math.max(...x), max_lat: Math.max(...y)};
  console.log(origin.code, trip.distance, trip.duration, coordinates.length, source_geometry_gap_m,
    waypoints.map(w => w.snap_distance_m), steps.map(s => s.name).filter(Boolean).slice(-5),
    coordinates.slice(-3));
  return {code: origin.code, name: origin.name, requested, waypoints, source_geometry_gap_m,
    geometry, distance_m: trip.distance, duration_s: trip.duration, points: coordinates.length,
    modes, bounds, geometry_sha256: hash(JSON.stringify(geometry)),
    response_sha256: hash(JSON.stringify(result))};
}

function save(output, data, mode) {
  if (mode === '--generate') {
    fs.writeFileSync(output, JSON.stringify(data, null, 2) + '\n', {flag: 'wx'});
  } else {
    const saved = JSON.parse(fs.readFileSync(output, 'utf8'));
    // Editorial approval is independent from the generated path.
    if (data.snapshots) {
      assert([data.status, 'approved'].includes(saved.status));
      saved.status = data.status;
    }
    assert.deepEqual(saved, data);
  }
}

async function main() {
  const [dir, mode, scope] = process.argv.slice(2);
  assert(dir && ['--check', '--generate'].includes(mode), 'Expected OSRM directory and --check or --generate');
  assert([undefined, '--vila-only'].includes(scope));
  const root = path.resolve(dir);
  const binding = path.join(root, 'binding_napi_v8/node_osrm.node');
  const {engine, map_data, coordinate_system, geometry_hash_format} = pilot;
  await Promise.all([
    verifyFile(binding, '1f6726a7bacd0734a5b1dc3491a36de96997d450bb4c03517e025faa86152033'),
    verifyFile(path.join(root, map_data.extract), map_data.sha256),
    verifyFile(path.join(root, 'osrm-backend-26.10.0/profiles/car.lua'), engine.profile_sha256),
  ]);
  const { OSRM } = require(binding);
  const router = new OSRM({path: path.join(root, 'norte-261203.osrm'), algorithm: 'MLD'});
  const route = promisify(router.route.bind(router));
  if (scope === '--vila-only') {
    // These disconnected road legs are research material, never a route import.
    const terminal = {osm_node: 6662228156, longitude: -54.6963031, latitude: -2.4237792};
    const aninduba = {osm_node: 9039094273, longitude: -54.9121862, latitude: -2.1769175};
    const village = {osm_node: 3312655980, longitude: -55.1522888, latitude: -2.2727172};
    const approaches = [];
    for (const origin of origins.slice(0, 4)) {
      approaches.push(await preview(route, origin, terminal));
    }
    const onward = await preview(route, {
      code: 'aninduba', name: 'Porto do Aninduba',
      requested: [[aninduba.longitude, aninduba.latitude]],
    }, village);
    assert(onward.geometry.coordinates.some(([lon, lat]) =>
      gap([lon, lat], [-55.1400099, -2.2866066]) < 1));
    save(path.join(__dirname, 'tapajos_vila_socorro_trechos.json'), {
      task: 'ECO-2623', status: 'blocked_disconnected_road_legs_only',
      coordinate_system, engine, map_data, geometry_hash_format,
      terminal, aninduba, village, approaches, ferry: null, onward,
    }, mode);
    return;
  }
  for (const key of ['ponta_de_pedras', 'aramanai']) {
    const base = path.join(__dirname, 'tapajos_' + key);
    const {task, slug, destination, origin_codes} = require(base + '.json');
    assert.deepEqual(origin_codes, origins.slice(0, key === 'aramanai' ? 5 : 4).map(s => s.code));
    console.log(slug);
    const snapshots = [];
    for (const origin of origins.slice(0, origin_codes.length)) {
      snapshots.push(await preview(route, origin, destination));
    }
    const data = {status: 'provisional_local_preview_not_for_publication', task, route_slug: slug,
      coordinate_system, engine, map_data, destination, travel_scope: 'road_only_to_community_junction',
      invocation: 'OSRM native Node binding, MLD, GeoJSON full overview, steps, no alternatives, no HTTP',
      geometry_hash_format, snapshots};
    save(base + '_osrm.json', data, mode);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });

import assert from 'node:assert/strict';
import path from 'node:path';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'vite';

// Checks the pure helpers behind synced activities: route decoding and second-precision durations.
// Run with: node scripts/check-activity-data.mjs
const middlewareServer = createHttpServer();
const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': path.resolve('src') } },
  server: { middlewareMode: true, hmr: { server: middlewareServer }, preTransformRequests: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: 'custom',
});
try {
  const { decodePolyline, routeSegments } = await server.ssrLoadModule('/src/lib/polyline.ts');
  const { workoutSeconds, workoutMinutes, totals, avgPace } = await server.ssrLoadModule('/src/lib/progressStats.ts');

  // Google's documented polyline example.
  const pts = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  assert.deepEqual(pts, [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
  assert.deepEqual(decodePolyline(''), []);
  assert.equal(decodePolyline('_p~iF~ps|U_ulL').length, 1, 'a truncated point is dropped, not guessed');
  assert.deepEqual(routeSegments(null), []);
  assert.deepEqual(routeSegments('_p~iF~ps|U'), [], 'one point is not a route');
  assert.equal(routeSegments('_p~iF~ps|U_ulLnnqC')[0].length, 2);

  // Synced activities carry exact seconds; hand-logged ones only whole minutes.
  const manual = { duration_minutes: 40, distance_km: 8, type: 'run' };
  const synced = { duration_minutes: 52, moving_seconds: 3125, distance_km: 10.04, type: 'run' };
  assert.equal(workoutSeconds(manual), 2400);
  assert.equal(workoutSeconds(synced), 3125);
  assert.equal(workoutSeconds({ duration_minutes: null }), 0);
  assert.equal(workoutMinutes(synced), 3125 / 60);
  assert.equal(totals([manual, synced]).minutes, 40 + 3125 / 60);
  assert.equal(Math.round(avgPace(synced)), Math.round(3125 / 10.04));
  assert.equal(avgPace({ ...synced, avg_pace_sec_per_km: 300 }), 300, 'a provider-reported pace wins');
  assert.equal(avgPace({ duration_minutes: null, distance_km: 5 }), null);

  console.log('PASS: polyline decoding and second-precision durations verified.');
} finally {
  await server.close();
  middlewareServer.close();
}

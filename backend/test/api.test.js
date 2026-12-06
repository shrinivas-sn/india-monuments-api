'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../src/app');
const { ATTRIBUTION } = require('../src/monuments-service');

const readData = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', name), 'utf8'));

function listen(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
  });
}

async function getJson(baseUrl, path) {
  const res = await fetch(`${baseUrl}${path}`);
  return { status: res.status, headers: res.headers, body: await res.json() };
}

test('known-truth monuments: S-BR-2, N-AP-1, and S-MH-1', async () => {
  const { app } = createApp({ rateLimit: false, quiet: true });
  const { server, url } = await listen(app);
  try {
    const br2 = await getJson(url, '/v1/monuments/S-BR-2');
    assert.equal(br2.status, 200);
    assert.equal(br2.body.success, true);
    assert.equal(br2.body.data.name, 'Fort of Daud Khan');
    assert.equal(br2.body.data.located_in, 'Aurangabad district');
    assert.equal(br2.body.data.state, 'Bihar');
    assert.equal(br2.body.data.protection_type, 'state');
    assert.equal(br2.body.meta.attribution, ATTRIBUTION);

    const ap1 = await getJson(url, '/v1/monuments/n-ap-1');
    assert.equal(ap1.status, 200);
    assert.equal(ap1.body.data.asi_id, 'N-AP-1');
    assert.equal(ap1.body.data.name, 'Gooty Fort');
    assert.equal(ap1.body.data.protection_type, 'national');

    const mh1 = await getJson(url, '/v1/monuments/S-MH-1');
    assert.equal(mh1.status, 200);
    assert.equal(mh1.body.data.name, 'Kharda Fort');
    assert.equal(mh1.body.data.state, 'Maharashtra');

    for (const [id, name, state] of [
      ['N-UP-A28', 'Taj Mahal', 'Uttar Pradesh'],
      ['N-OR-78', 'Konark Sun Temple', 'Odisha'],
      ['N-KA-D142', 'Gol Gumbaz', 'Karnataka'],
      ['N-TG-1', 'Charminar', 'Telangana'],
    ]) {
      const { data } = (await getJson(url, `/v1/monuments/${id}`)).body;
      assert.equal(data.name, name);
      assert.equal(data.state, state);
      assert.equal(data.protection_type, 'national');
    }
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('filtering, nearby haversine search, states list, health, and CORS *', async () => {
  const { app } = createApp({ rateLimit: false, quiet: true });
  const { server, url } = await listen(app);
  try {
    const health = await getJson(url, '/health');
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('access-control-allow-origin'), '*');
    assert.equal(health.body.meta.latest_fetched_at, readData('meta.json').fetched_at);
    assert.equal(health.body.data.counts.items, readData('monuments.json').length);

    const filtered = await getJson(url, '/v1/monuments?state=Karnataka&type=national&has_coordinates=true&limit=10');
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.data.length, 10);
    assert.ok(filtered.body.data.every((m) => m.state === 'Karnataka' && m.protection_type === 'national' && m.coordinates));

    const nearby = await getJson(url, '/v1/monuments/nearby?lat=25.036447222&lon=84.393647222&km=1');
    assert.equal(nearby.status, 200);
    assert.ok(nearby.body.data.some((m) => m.asi_id === 'S-BR-2'));
    assert.equal(nearby.body.data[0].asi_id, 'S-BR-2');
    assert.equal(nearby.body.data[0].distance_km, 0);

    const states = await getJson(url, '/v1/states');
    assert.equal(states.status, 200);
    assert.equal(states.body.data.length, readData('states.json').length);
    assert.ok(states.body.data.some((s) => s.state === 'Karnataka' && s.national > 0));
  } finally {
    await new Promise((r) => server.close(r));
  }
});

test('validation returns 400 on bad params/km/coords, 404 on unknown ASI ID, and 429 on rate limit', async () => {
  const { app } = createApp({ rateLimit: false, quiet: true });
  const { server, url } = await listen(app);
  try {
    for (const bad of [
      '/v1/monuments?has_coordinates=yes',
      '/v1/monuments?limit=101',
      '/v1/monuments?limit=0',
      '/v1/monuments?offset=-1',
      '/v1/monuments?state[a]=1',
      '/v1/monuments?q=a&q=b',
      '/v1/monuments/nearby?lon=77',
      '/v1/monuments/nearby?lat=25&lon=84&km=51',
      '/v1/monuments/nearby?lat=95&lon=84&km=5',
      '/v1/monuments/%',
    ]) {
      const res = await getJson(url, bad);
      assert.equal(res.status, 400, bad);
      assert.equal(res.body.success, false);
    }

    for (const [path404, code] of [
      ['/v1/monuments?type=local', 'UNKNOWN_TYPE'],
      ['/v1/monuments?state=Atlantis', 'UNKNOWN_STATE'],
    ]) {
      const res = await getJson(url, path404);
      assert.equal(res.status, 404, path404);
      assert.equal(res.body.error.code, code);
      assert.match(res.body.error.message, /Valid values: /);
    }

    const notFound = await getJson(url, '/v1/monuments/S-XX-99999');
    assert.equal(notFound.status, 404);
    assert.equal(notFound.body.error.code, 'NOT_FOUND');
  } finally {
    await new Promise((r) => server.close(r));
  }

  const rlApp = createApp({ rateLimitMax: 1, quiet: true }).app;
  const rl = await listen(rlApp);
  try {
    const first = await getJson(rl.url, '/v1/states');
    assert.equal(first.status, 200);
    const second = await getJson(rl.url, '/v1/states');
    assert.equal(second.status, 429);
    assert.equal(second.body.error.code, 'RATE_LIMITED');
  } finally {
    await new Promise((r) => rl.server.close(r));
  }
});

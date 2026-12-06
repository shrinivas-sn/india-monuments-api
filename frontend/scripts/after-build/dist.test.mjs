import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FRONTEND = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = join(FRONTEND, 'dist');

test('built dist contains prerendered routes, 404, GEO files, and OpenAPI spec', () => {
  for (const rel of [
    'index.html',
    '404.html',
    'docs/index.html',
    'playground/index.html',
    'guides/index.html',
    'status/index.html',
    'about/index.html',
    'robots.txt',
    'sitemap.xml',
    'llms.txt',
    'llms-full.txt',
    'openapi.json',
    'og-image.png',
  ]) {
    assert.ok(existsSync(join(DIST, rel)), `Missing dist/${rel}`);
  }

  const openapi = JSON.parse(readFileSync(join(DIST, 'openapi.json'), 'utf8'));
  assert.ok(openapi.paths['/v1/monuments']);
  assert.ok(openapi.paths['/v1/monuments/nearby']);
  assert.ok(openapi.paths['/v1/monuments/{asiId}'].get.parameters.length === 1);

  const homeHtml = readFileSync(join(DIST, 'index.html'), 'utf8');
  assert.ok(homeHtml.includes('Fort of Daud Khan'), 'Prerendered home HTML must include S-BR-2');
  assert.ok(homeHtml.includes('Gooty Fort'), 'Prerendered home HTML must include N-AP-1');
});

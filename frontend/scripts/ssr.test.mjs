import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const FRONTEND = join(dirname(fileURLToPath(import.meta.url)), '..');
const SSR_ENTRY = join(FRONTEND, 'dist-ssr', 'entry-server.js');

test('SSR renders every public route and 404 without errors', async () => {
  assert.ok(existsSync(SSR_ENTRY), 'dist-ssr/entry-server.js must exist before ssr test');
  const { render } = await import(pathToFileURL(SSR_ENTRY).href);
  const pkg = JSON.parse(readFileSync(join(FRONTEND, 'package.json'), 'utf8'));
  assert.ok(pkg.name);

  for (const route of [
    '/',
    '/asi-monuments-list',
    '/docs',
    '/playground',
    '/guides',
    '/guides/querying-monuments-by-state-and-radius',
    '/status',
    '/about',
  ]) {
    const html = render(route, 'https://india-monuments-api.vercel.app');
    assert.ok(html.includes('<h1>'), `${route} missing <h1>`);
    assert.ok(html.includes('India Protected Monuments API'), `${route} missing brand header`);
    if (route === '/asi-monuments-list') {
      assert.ok(html.includes('ASI protected monuments list, state wise'), '/asi-monuments-list missing H1');
    }
  }

  const notFound = render('/nonexistent-route', 'https://india-monuments-api.vercel.app');
  assert.ok(notFound.includes('Page not found'));
});

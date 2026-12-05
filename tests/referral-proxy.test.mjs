import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = await readFile(new URL('../app/api/referral/route.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const dependencies = {
  '@/lib/cookie-names': { cookieName: name => name },
  '@/lib/server-user': { getBackendUrl: () => 'https://backend.test' },
};
const loaded = { exports: {} };
new Function('require', 'module', 'exports', compiled)(name => dependencies[name] ?? require(name), loaded, loaded.exports);

test('referral cookie survives a Vercel rewrite and reaches the API-host OAuth callback', async (t) => {
  const previous = process.env.APP_ORIGIN;
  process.env.APP_ORIGIN = 'https://gathos.com';
  t.after(() => previous === undefined ? delete process.env.APP_ORIGIN : process.env.APP_ORIGIN = previous);
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }));
  const request = new Request('https://gathos-dashboard.vercel.app/dashboard/api/referral', {
    method: 'POST', headers: { origin: 'https://gathos.com', 'content-type': 'application/json' },
    body: JSON.stringify({ code: 'PARTNER' }),
  });
  request.nextUrl = new URL(request.url);
  request.cookies = { get() {} };
  const response = await loaded.exports.POST(request);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('set-cookie'), /Domain=\.gathos\.com/);
  assert.match(response.headers.get('set-cookie'), /HttpOnly/);
});

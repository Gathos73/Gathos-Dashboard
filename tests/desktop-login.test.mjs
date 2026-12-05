import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DESKTOP_CALLBACK, DESKTOP_TRANSACTION_KEY, DESKTOP_TRANSACTION_TTL_MS, clearDesktopTransaction,
  isDesktopResumeQuery, restoreDesktopTransaction, safeDashboardReturnTo, storeDesktopTransaction,
  trustedOAuthReturnTo, validateDesktopRedirect, validateDesktopRequest,
} from '../lib/desktop-login.ts';
import { safeLoginDestination } from '../lib/purchase.ts';

const state = 'production-test-state-123456';
const valid = { callback_url: DESKTOP_CALLBACK, state, source: 'desktop-mac' };
function memoryStorage() {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key), data };
}

test('accepts only exact desktop request parameters and validates values', () => {
  assert.deepEqual(validateDesktopRequest(valid), { callbackUrl: DESKTOP_CALLBACK, state, source: 'desktop-mac' });
  for (const candidate of [
    { ...valid, callback_url: 'https://auth/callback' }, { ...valid, callback_url: 'gathos://evil/callback' },
    { ...valid, callback_url: 'gathos://auth/elsewhere' }, { ...valid, state: undefined },
    { ...valid, state: 'short' }, { ...valid, state: 'x'.repeat(513) }, { ...valid, source: 'web' },
    { ...valid, state: [state] }, { ...valid, extra: 'https://evil.test' },
  ]) assert.equal(validateDesktopRequest(candidate), null);
  assert.equal(validateDesktopRequest({ ...valid, state: 'x'.repeat(512) })?.state.length, 512);
});

test('accepts exact resume query only', () => {
  assert.equal(isDesktopResumeQuery({ resume: '1' }), true);
  assert.equal(isDesktopResumeQuery({ resume: '1', next: '/' }), false);
});

test('stores, restores, expires, and clears only validated transaction fields', () => {
  const storage = memoryStorage();
  const transaction = storeDesktopTransaction(storage, validateDesktopRequest(valid), 100_000);
  assert.equal(DESKTOP_TRANSACTION_KEY, 'gathos_desktop_login_v1');
  assert.deepEqual(Object.keys(JSON.parse(storage.getItem(DESKTOP_TRANSACTION_KEY))).sort(), ['callbackUrl', 'createdAt', 'source', 'state']);
  assert.deepEqual(restoreDesktopTransaction(storage, 100_001), { status: 'ready', transaction });
  assert.equal(restoreDesktopTransaction(storage, 100_000 + DESKTOP_TRANSACTION_TTL_MS + 1).status, 'expired');
  assert.equal(storage.getItem(DESKTOP_TRANSACTION_KEY), null);
  storeDesktopTransaction(storage, validateDesktopRequest(valid)); clearDesktopTransaction(storage);
  assert.equal(storage.getItem(DESKTOP_TRANSACTION_KEY), null);
});

test('accepts only allowlisted internal login return destinations', () => {
  assert.equal(safeDashboardReturnTo('/desktop-login'), '/desktop-login');
  assert.equal(safeDashboardReturnTo('/desktop-login?resume=1'), '/desktop-login?resume=1');
  assert.equal(safeLoginDestination('/desktop-login?resume=1', null, null), '/desktop-login?resume=1');
  for (const value of ['https://evil.test', '//evil.test', '/\\evil.test', '/desktop-login?next=https://evil.test', '/%2f%2fevil.test', 'javascript:alert(1)', '/unknown']) {
    assert.equal(safeDashboardReturnTo(value), null);
    assert.equal(safeLoginDestination(value, null, null), '/');
  }
  assert.equal(safeDashboardReturnTo(['/desktop-login?resume=1', '/']), null);
  assert.equal(trustedOAuthReturnTo('/desktop-login?resume=1', 'https://dashboard.gathos.com'), 'https://dashboard.gathos.com/desktop-login?resume=1');
  assert.equal(trustedOAuthReturnTo('/desktop-login?resume=1', 'https://gathos.com/dashboard/'), 'https://gathos.com/dashboard/desktop-login?resume=1');
  assert.equal(trustedOAuthReturnTo('https://evil.test', 'https://dashboard.gathos.com'), null);
});

test('validates only matching one-time desktop callbacks', () => {
  const callback = `gathos://auth/callback?code=single-use&state=${state}`;
  assert.equal(validateDesktopRedirect(callback, state), true);
  for (const url of [
    `gathos://evil/callback?code=x&state=${state}`, `gathos://auth/elsewhere?code=x&state=${state}`,
    `gathos://auth/callback?code=x&state=other`, `gathos://auth/callback?state=${state}`,
    `gathos://auth/callback?code=x&state=${state}&access_token=secret`,
    `gathos://user:password@auth/callback?code=x&state=${state}`,
    `gathos://auth/callback?code=x&code=y&state=${state}`,
  ]) assert.equal(validateDesktopRedirect(url, state), false);
});

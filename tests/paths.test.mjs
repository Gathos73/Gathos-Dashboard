import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dashboardPath, dashboardRoute, dashboardUrl } from '../lib/paths.ts';

test('API, media and browser navigations retain the dashboard mount', () => {
  for (const path of ['/api/auth/me', '/api/assets/123/download', '/login?plan=pro', '/']) {
    assert.equal(dashboardPath(path), `/dashboard${path}`);
    assert.equal(dashboardPath(dashboardPath(path)), `/dashboard${path}`);
  }
  assert.equal(dashboardPath('/dashboard?tab=docs'), '/dashboard?tab=docs');
  assert.equal(dashboardPath('/dashboard-other'), '/dashboard/dashboard-other');
  for (const value of ['https://storage.test/audio', 'data:image/png;base64,AA==', 'blob:https://gathos.com/id', '//storage.test/image', '#main']) {
    assert.equal(dashboardPath(value), value);
  }
});

test('OAuth destinations preserve the prefix with either origin or app URL configuration', () => {
  for (const base of ['https://gathos.com', 'https://gathos.com/dashboard/']) {
    assert.equal(dashboardUrl('/checkout?plan=pro&priority=1', base), 'https://gathos.com/dashboard/checkout?plan=pro&priority=1');
  }
  assert.equal(dashboardRoute('/dashboard/voices?x=1'), '/voices?x=1');
  assert.equal(dashboardRoute('/dashboard'), '/');
  assert.equal(dashboardRoute('/dashboard?tab=docs'), '/?tab=docs');
  assert.equal(dashboardRoute('/dashboard-other'), '/dashboard-other');
});

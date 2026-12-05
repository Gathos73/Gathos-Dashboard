import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import ts from 'typescript';
import * as purchase from '../lib/purchase.ts';
import { trustedOAuthReturnTo } from '../lib/desktop-login.ts';
import { findPlanOffer } from '../lib/plan-catalog.ts';
import * as paths from '../lib/paths.ts';

const require = createRequire(import.meta.url);
const source = await readFile(new URL('../app/login/page.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;
const priority = { code: 'pro', display_name: 'Pro · High priority', priority_plan: true };
const plan = { code: 'pro', display_name: 'Pro', priority_option: priority };
function loadPage(user = null) {
  const dependencies = {
    'next/link': { default: 'Link' },
    'next/navigation': { redirect(destination) { throw new Error(`redirect:${destination}`); } },
    '@/components/icons': Object.fromEntries(['ArrowLeftIcon', 'AnalyticsIcon', 'CheckIcon', 'KeyIcon', 'SparklesIcon'].map(name => [name, name])),
    '@/lib/server-user': { getCurrentUser: async () => user },
    '@/lib/purchase': purchase,
    '@/lib/desktop-login': { trustedOAuthReturnTo },
    '@/lib/paths': paths,
    './login-form': { LoginForm: 'LoginForm' },
    '@/lib/server-plan-catalog': { getPublicPlanCatalog: async () => ({ plans: [plan] }) },
    '@/lib/plan-catalog': { findPlanOffer },
  };
  const loaded = { exports: {} };
  new Function('module', 'exports', 'require', compiled)(loaded, loaded.exports, name => dependencies[name] ?? require(name));
  return loaded.exports.default;
}
function find(node, predicate) {
  if (Array.isArray(node)) return node.map(child => find(child, predicate)).find(Boolean);
  if (!node?.props) return undefined;
  return predicate(node) ? node : find(node.props.children, predicate);
}
const origin = process.env.APP_ORIGIN || process.env.NEXT_PUBLIC_DASHBOARD_URL || 'https://gathos.com';
function assertOAuthReturnTo(tree, destination) {
  for (const path of ['/api/auth/google', '/api/auth/github', '/api/auth/login']) {
    const link = find(tree, node => node.type === 'Link' && node.props.href.startsWith(path));
    assert.ok(link);
    assert.equal(new URL(link.props.href, origin).searchParams.get('return_to'), destination ? paths.dashboardUrl(destination, origin) : null);
  }
}

test('priority checkout survives password login, signup, and all OAuth providers', async () => {
  const tree = await loadPage()({ searchParams: Promise.resolve({ plan: 'pro', priority: '1', signup: '1' }) });
  const form = find(tree, node => node.type === 'LoginForm');
  assert.equal(form.props.destination, '/checkout?plan=pro&priority=1');
  assert.equal(form.props.startWithSignup, true);
  assertOAuthReturnTo(tree, '/checkout?plan=pro&priority=1');
});

test('desktop resume still wins over purchase parameters and rejects arbitrary return URLs', async () => {
  const tree = await loadPage()({ searchParams: Promise.resolve({ returnTo: '/desktop-login?resume=1', plan: 'pro', priority: '1' }) });
  assert.equal(find(tree, node => node.type === 'LoginForm').props.destination, '/desktop-login?resume=1');
  assertOAuthReturnTo(tree, '/desktop-login?resume=1');
  const untrusted = await loadPage()({ searchParams: Promise.resolve({ returnTo: 'https://untrusted.test' }) });
  assert.equal(find(untrusted, node => node.type === 'LoginForm').props.destination, '/');
  assertOAuthReturnTo(untrusted, null);
});

test('a confirmed checkout return takes precedence over a newly selected priority plan', async () => {
  const checkout = '00000000-0000-4000-8000-000000000001';
  const tree = await loadPage()({ searchParams: Promise.resolve({ plan: 'pro', priority: '1', checkout }) });
  const destination = `/checkout/success?checkout=${checkout}`;
  assert.equal(find(tree, node => node.type === 'LoginForm').props.destination, destination);
  assertOAuthReturnTo(tree, destination);
});

test('already signed-in users retain priority and desktop return destinations', async () => {
  const page = loadPage({ userId: 'test-user' });
  await assert.rejects(page({ searchParams: Promise.resolve({ plan: 'pro', priority: '1' }) }), /redirect:\/checkout\?plan=pro&priority=1/);
  await assert.rejects(page({ searchParams: Promise.resolve({ returnTo: '/desktop-login?resume=1' }) }), /redirect:\/desktop-login\?resume=1/);
});

test('offer redemption survives password signup and all OAuth providers', async () => {
  const destination = '/redeem/12345678-1234-4234-8234-123456789abc.' + 'a'.repeat(64);
  const tree = await loadPage()({ searchParams: Promise.resolve({ returnTo: destination, signup: '1' }) });
  assert.equal(find(tree, node => node.type === 'LoginForm').props.destination, destination);
  assert.equal(find(tree, node => node.type === 'LoginForm').props.redeemingOffer, true);
  assertOAuthReturnTo(tree, destination);
  await assert.rejects(loadPage({ userId: 'existing' })({ searchParams: Promise.resolve({ returnTo: destination }) }), new RegExp('redirect:' + destination));
  assert.equal(purchase.safeLoginDestination('//evil.test/redeem/token', null, null), '/');
  assert.equal(purchase.safeLoginDestination(destination + '?redirect=https://evil.test', null, null), '/');
});

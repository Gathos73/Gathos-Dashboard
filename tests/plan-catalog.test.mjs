import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../lib/plan-catalog.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { findPlanOffer, formatPlanAmount } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('priority selection uses the same plan code with an explicit variant', () => {
  const priority = { code: 'pro', price_minor: 2400, priority_plan: true };
  const base = { code: 'pro', price_minor: 1900, priority_option: priority };
  assert.deepEqual(findPlanOffer({ plans: [base] }, 'pro', true), { plan: base, selected: priority });
  assert.deepEqual(findPlanOffer({ plans: [base] }, 'pro'), { plan: base, selected: base });
  assert.equal(findPlanOffer({ plans: [base] }, 'invented_priority', true), null);
  assert.equal(findPlanOffer({ plans: [{ ...base, priority_option: null }] }, 'pro', true), null);
});

test('prices preserve the currency minor-unit exponent', () => {
  assert.equal(formatPlanAmount(1900, 'USD'), '$19');
  assert.equal(formatPlanAmount(1999, 'USD'), '$19.99');
  assert.equal(formatPlanAmount(1900, 'JPY'), '¥1,900');
  assert.match(formatPlanAmount(19250, 'KWD'), /19\.250$/);
});

const purchaseSource = await readFile(new URL('../lib/purchase.ts', import.meta.url), 'utf8');
const purchaseCompiled = ts.transpileModule(purchaseSource, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { purchaseDestination } = await import(`data:text/javascript;base64,${Buffer.from(purchaseCompiled).toString('base64')}`);
test('signup and login retain the variant and payment success takes precedence', () => {
  assert.equal(purchaseDestination('pro', null, true), '/checkout?plan=pro&priority=1');
  assert.equal(purchaseDestination('pro'), '/checkout?plan=pro');
  assert.equal(purchaseDestination('pro', 'id', true), '/checkout/success?checkout=id');
  assert.equal(purchaseDestination(null, null, true), '/');
});

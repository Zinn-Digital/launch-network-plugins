'use strict';

const test = require('node:test');
const assert = require('node:assert');
const zapier = require('zapier-platform-core');
const App = require('../index');
const { addKey, cleanSite, withDomainId, draftId } = require('../lib');

const appTester = zapier.createAppTester(App);
const fakeZ = { errors: { Error: class extends Error {} } };
const authData = { site: 'thelaunchdirectory.com', api_key: 'k_test' };

test('cleanSite accepts a bare or full address and refuses junk', () => {
  assert.strictEqual(cleanSite('https://TheLaunchDirectory.com/x'), 'thelaunchdirectory.com');
  assert.strictEqual(cleanSite('not a site'), undefined);
  assert.strictEqual(cleanSite(''), undefined);
});

test('the key is added only to the connected site API', () => {
  const own = addKey({ url: 'https://thelaunchdirectory.com/api/v1/me', headers: {} }, fakeZ, { authData });
  assert.strictEqual(own.headers.Authorization, 'Bearer k_test');
  for (const url of [
    'https://thelaunchdirectory.com/mcp/network',
    'https://othersite.com/api/v1/me',
    'https://thelaunchdirectory.com.evil.example/api/v1/me',
    'http://thelaunchdirectory.com/api/v1/me',
  ]) {
    const r = addKey({ url, headers: {} }, fakeZ, { authData });
    assert.strictEqual(r.headers.Authorization, undefined, url);
  }
});

test('network rows get the domain as id and rows with no domain are dropped', () => {
  assert.deepStrictEqual(withDomainId([{ domain: 'a.com', name: 'A' }, { name: 'no domain' }]), [
    { id: 'a.com', domain: 'a.com', name: 'A' },
  ]);
});

test('a draft id that could change the path is refused', () => {
  assert.throws(() => draftId(fakeZ, '../me'));
  assert.strictEqual(draftId(fakeZ, ' abc-123 '), 'abc-123');
});

test('live: new launch on the network returns newest rows with ids', async () => {
  const rows = await appTester(App.triggers.new_network_launch.operation.perform, { authData: { site: 'thelaunchdirectory.com' }, inputData: {} });
  assert.ok(rows.length > 0);
  for (const r of rows) assert.ok(r.id && r.name, JSON.stringify(r));
  assert.strictEqual(new Set(rows.map((r) => r.id)).size, rows.length);
});

test('live: new launch on a site returns rows with ids', async () => {
  const rows = await appTester(App.triggers.new_site_launch.operation.perform, {
    authData: { site: 'thelaunchdirectory.com' },
    inputData: { site: 'thelaunchdirectory.com' },
  });
  assert.ok(rows.length > 0);
  for (const r of rows) assert.ok(r.id !== undefined && r.name);
});

test('live: find launch answers a search', async () => {
  const rows = await appTester(App.searches.find_launch.operation.perform, { authData: { site: 'thelaunchdirectory.com' }, inputData: { q: 'ai' } });
  assert.ok(rows.length > 0);
});

test('live: a wrong key is refused as an auth error', async () => {
  await assert.rejects(
    appTester(App.authentication.test, { authData: { site: 'thelaunchdirectory.com', api_key: 'wrong' }, inputData: {} }),
    (e) => /RefreshAuthError|401|key|auth|sign/i.test(`${e.name} ${e.message}`),
  );
});

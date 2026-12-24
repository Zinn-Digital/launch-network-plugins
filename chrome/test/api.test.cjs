// node --test chrome/test/  — unit tests for the extension's API helper (no network).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const LD = require("../api.js");

const fake = (status, body, seen = {}) => async (url, init) => {
  seen.url = url;
  seen.body = JSON.parse(init.body);
  return { ok: status < 300, status, json: async () => body };
};

test("submittableUrl keeps real websites and refuses the rest", () => {
  assert.equal(LD.submittableUrl("https://www.example.com/pricing?x=1"), "https://www.example.com/");
  assert.equal(LD.submittableUrl("http://a.io"), "http://a.io/");
  for (const bad of ["chrome://extensions", "file:///etc/hosts", "http://localhost:3000", "http://127.0.0.1/", "about:blank", "nope", "http://app.localhost/"]) {
    assert.equal(LD.submittableUrl(bad), null, bad);
  }
});

test("search posts tools/call to the network endpoint", async () => {
  const seen = {};
  const out = await LD.search(" crm ", "votes", fake(200, { result: { structuredContent: { items: [], sites_searched: 52 } } }, seen));
  assert.equal(out.sites_searched, 52);
  assert.equal(seen.url, "https://thelaunchdirectory.com/mcp/network");
  assert.deepEqual(seen.body.params, { name: "search_network", arguments: { q: "crm", sort: "votes", limit: 25 } });
});

test("errors: tool error, rpc error, http, unreachable, empty answer", async () => {
  await assert.rejects(LD.callTool("x", {}, fake(200, { result: { isError: true, structuredContent: { error: { message: "bad url" } } } })), /bad url/);
  await assert.rejects(LD.callTool("x", {}, fake(200, { error: { message: "nope" } })), /nope/);
  await assert.rejects(LD.callTool("x", {}, fake(500, {})), /http 500/);
  await assert.rejects(LD.callTool("x", {}, async () => { throw new Error("x"); }), /unreachable/);
  await assert.rejects(LD.callTool("x", {}, fake(200, { result: {} })), /bad answer/);
});

test("submitLink fills the product address into an https submit page only", () => {
  assert.equal(
    LD.submitLink("https://beastlaunches.com/submit", "https://a.com/"),
    "https://beastlaunches.com/submit?url=https%3A%2F%2Fa.com%2F",
  );
  assert.equal(LD.submitLink("http://x.com/submit", "https://a.com/"), null);
  assert.equal(LD.submitLink("javascript:alert(1)", "https://a.com/"), null);
  assert.equal(LD.submitLink("not a url", "https://a.com/"), null);
});

test("plan passes the chosen sites through", async () => {
  const seen = {};
  await LD.plan("https://a.com/", ["all"], fake(200, { result: { structuredContent: { sites: [] } } }, seen));
  assert.deepEqual(seen.body.params.arguments, { url: "https://a.com/", sites: ["all"] });
});

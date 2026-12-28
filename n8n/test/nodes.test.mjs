// Unit tests against the compiled nodes, with a fake n8n context (no network).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { LaunchDirectory } = require("../dist/nodes/LaunchDirectory/LaunchDirectory.node.js");
const { LaunchDirectoryTrigger, newSince, launchKey } = require("../dist/nodes/LaunchDirectory/LaunchDirectoryTrigger.node.js");
const { cleanSite } = require("../dist/nodes/LaunchDirectory/GenericFunctions.js");

function ctx(params, responder, extra = {}) {
  const calls = [];
  const staticData = extra.staticData ?? {};
  const c = {
    calls,
    getInputData: () => [{ json: {} }],
    // Same contract as n8n: (name, itemIndex, fallback) in an action, (name, fallback) in a trigger.
    getNodeParameter: (name, ...rest) => {
      if (name in params) return params[name];
      const fallback = extra.poll ? rest[0] : rest[1];
      if (fallback === undefined) throw new Error(`missing param ${name}`);
      return fallback;
    },
    getNode: () => ({ name: "LD", type: "launchDirectory", typeVersion: 1, parameters: {} }),
    continueOnFail: () => false,
    getMode: () => extra.mode ?? "trigger",
    getWorkflowStaticData: () => staticData,
    getCredentials: async () => extra.creds ?? { site: "thelaunchdirectory.com", apiKey: "k" },
    helpers: {
      httpRequest: async (opts) => {
        calls.push({ auth: false, ...opts });
        return responder(opts);
      },
      httpRequestWithAuthentication: async function (name, opts) {
        calls.push({ auth: name, ...opts });
        return responder(opts);
      },
      returnJsonArray: (arr) => arr.map((json) => ({ json })),
    },
  };
  return c;
}

const rest = (body) => () => body;

test("search calls the network REST API with site keys and returns the items", async () => {
  const c = ctx(
    {
      resource: "launch",
      operation: "search",
      limit: 5,
      additionalFields: { q: " invoice ", sort: "votes", sites: "launchdir, Beast" },
    },
    rest({ items: [{ name: "A" }, { name: "B" }], sites_searched: 2 }),
  );
  const [out] = await new LaunchDirectory().execute.call(c);
  assert.deepEqual(out.map((o) => o.json.name), ["A", "B"]);
  assert.equal(c.calls[0].url, "https://thelaunchdirectory.com/api/v1/network/search");
  assert.equal(c.calls[0].method, "GET");
  assert.equal(c.calls[0].body, undefined);
  assert.deepEqual(c.calls[0].qs, { q: "invoice", sort: "votes", limit: 5, sites: "launchdir,beast" });
});

test("a bad site key is refused before any call", async () => {
  const c = ctx(
    { resource: "launch", operation: "search", limit: 5, additionalFields: { sites: "../x" } },
    rest({}),
  );
  await assert.rejects(new LaunchDirectory().execute.call(c), /Site keys/);
  assert.equal(c.calls.length, 0);
});

test("a refused network request becomes a node error, and plan asks for all sites", async () => {
  const c = ctx({ resource: "site", operation: "plan", url: "nope", additionalFields: { sites: "" } }, () => {
    throw Object.assign(new Error("Request failed with status code 400"), { httpCode: "400" });
  });
  await assert.rejects(new LaunchDirectory().execute.call(c), /refused or could not answer/);
  assert.equal(c.calls[0].url, "https://thelaunchdirectory.com/api/v1/network/plan");
  assert.deepEqual(c.calls[0].qs, { url: "nope", sites: "all" });
});

test("feed reads the site's REST API without credentials", async () => {
  const c = ctx(
    { resource: "launch", operation: "feed", site: "https://BeastLaunches.com/x", section: "today", additionalFields: { perPage: 3 } },
    () => ({ items: [{ id: 1 }] }),
  );
  const [out] = await new LaunchDirectory().execute.call(c);
  assert.equal(out.length, 1);
  assert.equal(c.calls[0].url, "https://beastlaunches.com/api/v1/launches");
  assert.equal(c.calls[0].auth, false);
  assert.deepEqual(c.calls[0].qs, { section: "today", per_page: 3 });
});

test("draft calls are signed and go only to the credential's own site", async () => {
  const c = ctx({ resource: "draft", operation: "submit", draftId: "12/../x" }, () => ({ ok: true }), {
    creds: { site: "beastlaunches.com", apiKey: "k" },
  });
  await new LaunchDirectory().execute.call(c);
  assert.equal(c.calls[0].auth, "launchDirectoryApi");
  assert.equal(c.calls[0].method, "POST");
  assert.equal(c.calls[0].url, "https://beastlaunches.com/api/v1/drafts/12%2F..%2Fx/submit");
});

test("a credential with no valid site is refused", async () => {
  const c = ctx({ resource: "draft", operation: "create", draftUrl: "https://a.com" }, () => ({}), {
    creds: { site: "not a domain", apiKey: "k" },
  });
  await assert.rejects(new LaunchDirectory().execute.call(c), /Site/);
  assert.equal(c.calls.length, 0);
});

test("cleanSite", () => {
  assert.equal(cleanSite("https://TheLaunchDirectory.com/path"), "thelaunchdirectory.com");
  assert.equal(cleanSite("localhost"), undefined);
  assert.equal(cleanSite("a b.com"), undefined);
});

test("newSince: first poll fires nothing, later polls fire only new launches, oldest first", () => {
  const first = newSince("site", [{ id: 2 }, { id: 1 }], undefined);
  assert.deepEqual(first.fresh, []);
  assert.deepEqual(first.seen, ["id:2", "id:1"]);
  const second = newSince("site", [{ id: 4 }, { id: 3 }, { id: 2 }], first.seen);
  assert.deepEqual(second.fresh.map((x) => x.id), [3, 4]);
  assert.deepEqual(second.seen, ["id:4", "id:3", "id:2", "id:1"]);
  const third = newSince("site", [{ id: 4 }, { id: 3 }], second.seen);
  assert.deepEqual(third.fresh, []);
});

test("launchKey: network launches key by domain", () => {
  assert.equal(launchKey("network", { domain: "a.com", found_on: [{ url: "u" }] }), "net:a.com");
  assert.equal(launchKey("network", { domain: null, found_on: [{ url: "u" }] }), "net:u");
});

test("trigger poll stores seen keys and emits only new launches", async () => {
  const staticData = {};
  let feed = [{ id: 1 }];
  const c = ctx({ scope: "site", site: "thelaunchdirectory.com" }, () => ({ items: feed }), { staticData, poll: true });
  const t = new LaunchDirectoryTrigger();
  assert.equal(await t.poll.call(c), null);
  feed = [{ id: 2 }, { id: 1 }];
  const out = await t.poll.call(c);
  assert.deepEqual(out[0].map((o) => o.json.id), [2]);
  assert.equal(c.calls[0].qs.section, "recent");
  assert.equal(await t.poll.call(c), null);
});

test("with no additional field added every operation keeps its default", async () => {
  const run = async (params) => {
    const c = ctx(params, rest({ items: [], sites: [] }));
    await new LaunchDirectory().execute.call(c);
    return c.calls[0].qs;
  };
  assert.deepEqual(await run({ resource: "launch", operation: "search", limit: 50 }), { sort: "relevance", limit: 50 });
  assert.deepEqual(
    await run({ resource: "launch", operation: "feed", site: "beastlaunches.com", section: "today" }),
    { section: "today", per_page: 20 },
  );
  assert.deepEqual(await run({ resource: "site", operation: "list" }), {});
  assert.deepEqual(await run({ resource: "site", operation: "plan", url: "https://a.com" }), {
    url: "https://a.com",
    sites: "all",
  });
});

test("site list and plan read their optional field", async () => {
  const list = ctx({ resource: "site", operation: "list", additionalFields: { filter: " saas " } }, rest({ sites: [] }));
  await new LaunchDirectory().execute.call(list);
  assert.deepEqual(list.calls[0].qs, { q: "saas" });
  const plan = ctx(
    { resource: "site", operation: "plan", url: "https://a.com", additionalFields: { sites: "beast" } },
    rest({}),
  );
  await new LaunchDirectory().execute.call(plan);
  assert.deepEqual(plan.calls[0].qs, { url: "https://a.com", sites: "beast" });
});

test("the network trigger passes its optional search words", async () => {
  const words = ctx({ scope: "network", additionalFields: { q: " ai " } }, () => ({ items: [] }), { poll: true });
  await new LaunchDirectoryTrigger().poll.call(words);
  assert.deepEqual(words.calls[0].qs, { q: "ai", sort: "newest", limit: 50 });
  const every = ctx({ scope: "network" }, () => ({ items: [] }), { poll: true });
  await new LaunchDirectoryTrigger().poll.call(every);
  assert.deepEqual(every.calls[0].qs, { sort: "newest", limit: 50 });
});

test("every icon a node or the credential names is in the package, light and dark", () => {
  const { LaunchDirectoryApi } = require("../dist/credentials/LaunchDirectoryApi.credentials.js");
  const icons = [
    ["nodes/LaunchDirectory", new LaunchDirectory().description.icon],
    ["nodes/LaunchDirectory", new LaunchDirectoryTrigger().description.icon],
    ["credentials", new LaunchDirectoryApi().icon],
  ];
  for (const [dir, icon] of icons) {
    assert.notEqual(icon.light, icon.dark);
    for (const file of [icon.light, icon.dark]) {
      assert.ok(existsSync(new URL(`../dist/${dir}/${file.replace("file:", "")}`, import.meta.url)), file);
    }
  }
});

import { describe, expect, it } from "vitest";
import {
  callTool,
  escapeMarkdown,
  Fetcher,
  normalizeProductUrl,
  planLaunch,
  productUrl,
  searchLaunches,
  totalVotes,
} from "../src/api";

function fakeFetch(status: number, body: unknown, seen: { body?: Record<string, unknown> } = {}): Fetcher {
  return async (_url, init) => {
    seen.body = JSON.parse(init.body);
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
}

describe("callTool", () => {
  it("returns structuredContent and sends a tools/call request", async () => {
    const seen: { body?: Record<string, unknown> } = {};
    const out = await searchLaunches(
      " invoice ",
      "votes",
      [],
      fakeFetch(200, { result: { structuredContent: { items: [], sites_searched: 52 } } }, seen),
    );
    expect(out.sites_searched).toBe(52);
    expect(seen.body?.method).toBe("tools/call");
    expect(seen.body?.params).toEqual({
      name: "search_network",
      arguments: { q: "invoice", sort: "votes", limit: 50 },
    });
  });

  it("raises the tool's own message when isError is set", async () => {
    const f = fakeFetch(200, {
      result: {
        isError: true,
        structuredContent: { error: { code: "invalid", message: "Pass the product's website" } },
      },
    });
    await expect(callTool("plan_network_submission", {}, f)).rejects.toThrow("Pass the product's website");
  });

  it("raises a JSON-RPC error", async () => {
    await expect(callTool("x", {}, fakeFetch(200, { error: { message: "Unknown tool" } }))).rejects.toThrow(
      "Unknown tool",
    );
  });

  it("raises on HTTP failure and on an unreachable host", async () => {
    await expect(callTool("x", {}, fakeFetch(503, {}))).rejects.toThrow("HTTP 503");
    const down: Fetcher = async () => {
      throw new Error("ENOTFOUND");
    };
    await expect(callTool("x", {}, down)).rejects.toThrow("could not be reached");
  });

  it("refuses an answer with no structuredContent", async () => {
    await expect(callTool("x", {}, fakeFetch(200, { result: {} }))).rejects.toThrow("does not understand");
  });
});

describe("planLaunch", () => {
  it("asks for every site when none are picked", async () => {
    const seen: { body?: Record<string, unknown> } = {};
    await planLaunch(
      "https://a.com",
      [],
      fakeFetch(200, { result: { structuredContent: { url: "", sites: [] } } }, seen),
    );
    expect((seen.body?.params as { arguments: { sites: string[] } }).arguments.sites).toEqual(["all"]);
  });
});

describe("helpers", () => {
  const launch = {
    name: "A",
    tagline: null,
    website: null,
    domain: "a.com",
    found_on: [
      { site: "x", site_name: "X", url: "https://x/a", votes: 2 },
      { site: "y", site_name: "Y", url: "https://y/a", votes: 3 },
    ],
  };
  it("sums votes over every site", () => expect(totalVotes(launch)).toBe(5));
  it("falls back to the domain for the product URL", () => {
    expect(productUrl(launch)).toBe("https://a.com");
    expect(productUrl({ ...launch, website: "https://w.io" })).toBe("https://w.io");
    expect(productUrl({ ...launch, domain: null })).toBeUndefined();
  });
  it("normalizes a typed product URL", () => {
    expect(normalizeProductUrl("example.com")).toBe("https://example.com/");
    expect(normalizeProductUrl("http://a.io/x")).toBe("http://a.io/x");
    expect(normalizeProductUrl("notaurl")).toBeUndefined();
    expect(normalizeProductUrl("  ")).toBeUndefined();
  });
});

describe("review fixes (#35861)", () => {
  it("gives every request a timeout, and names a stalled request as one", async () => {
    let signal: AbortSignal | undefined;
    const ok: Fetcher = async (_url, init) => {
      signal = init.signal;
      return { ok: true, status: 200, json: async () => ({ result: { structuredContent: { sites: [] } } }) };
    };
    await callTool("list_network_sites", {}, ok);
    expect(signal).toBeInstanceOf(AbortSignal);
    const stalled: Fetcher = async () => {
      throw new DOMException("The operation timed out.", "TimeoutError");
    };
    await expect(callTool("list_network_sites", {}, stalled)).rejects.toThrow("took too long");
  });

  it("escapes listing text so it cannot inject links or images", () => {
    expect(escapeMarkdown("![x](https://evil.test/a.png) [click](https://evil.test) *b* `c` <i>")).toBe(
      "\\!\\[x\\]\\(https://evil.test/a.png\\) \\[click\\]\\(https://evil.test\\) \\*b\\* \\`c\\` \\<i\\>",
    );
    expect(escapeMarkdown("# Heading_1")).toBe("\\# Heading\\_1");
  });
});

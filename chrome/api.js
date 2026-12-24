// The Launch Directory network's public, read-only MCP endpoint (JSON-RPC tools/call).
// No key, no account; nothing is submitted or charged by these calls.
(function (root) {
  "use strict";
  const ENDPOINT = "https://thelaunchdirectory.com/mcp/network";
  let nextId = 1;

  async function callTool(name, args, fetcher) {
    const f = fetcher || root.fetch.bind(root);
    let res;
    try {
      res = await f(ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method: "tools/call", params: { name, arguments: args } }),
      });
    } catch {
      throw new Error("unreachable");
    }
    if (!res.ok) throw new Error("http " + res.status);
    const body = await res.json();
    if (body.error) throw new Error(body.error.message || "refused");
    const content = body.result && body.result.structuredContent;
    if ((body.result && body.result.isError) || (content && content.error)) {
      throw new Error((content && content.error && content.error.message) || "refused");
    }
    if (!content) throw new Error("bad answer");
    return content;
  }

  /** Only http(s) pages with a real host can be submitted (not chrome://, file://, localhost or IPs). */
  function submittableUrl(raw) {
    let u;
    try {
      u = new URL(raw);
    } catch {
      return null;
    }
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname;
    if (!host.includes(".") || /^[\d.]+$/.test(host) || host.endsWith(".localhost")) return null;
    return u.origin + "/";
  }

  /** The site's public submit page with the product address filled in; only https submit pages are used. */
  function submitLink(submitPage, productUrl) {
    let u;
    try {
      u = new URL(submitPage);
    } catch {
      return null;
    }
    if (u.protocol !== "https:") return null;
    u.searchParams.set("url", productUrl);
    return u.toString();
  }

  const api = {
    ENDPOINT,
    callTool,
    submittableUrl,
    submitLink,
    search: (q, sort, fetcher) =>
      callTool("search_network", { q: (q || "").trim().slice(0, 200), sort, limit: 25 }, fetcher),
    sites: (fetcher) => callTool("list_network_sites", {}, fetcher).then((r) => r.sites),
    plan: (url, sites, fetcher) => callTool("plan_network_submission", { url, sites }, fetcher),
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LD = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

'use strict';

const NETWORK_ENDPOINT = 'https://thelaunchdirectory.com/mcp/network';

/** A bare domain such as "thelaunchdirectory.com" (no scheme, no path), or undefined. */
const cleanSite = (raw) => {
  const site = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(site) ? site : undefined;
};

/** The connected site: every key-signed call goes there, so a key is never sent to another domain. */
const accountSite = (z, bundle) => {
  const site = cleanSite(bundle.authData.site);
  if (!site) {
    throw new z.errors.Error('Set Site to a domain, e.g. thelaunchdirectory.com', 'InvalidSite', 400);
  }
  return site;
};

/** Adds the key only to requests for the connected site's own API (never to the network endpoint or elsewhere). */
const addKey = (request, z, bundle) => {
  const site = cleanSite(bundle.authData && bundle.authData.site);
  const key = bundle.authData && bundle.authData.api_key;
  if (site && key && String(request.url || '').startsWith(`https://${site}/api/v1/`)) {
    request.headers = request.headers || {};
    request.headers.Authorization = `Bearer ${key}`;
  }
  return request;
};

/** Turns an API error body into a readable Zapier error. */
const checkResponse = (response, z) => {
  if (response.status >= 400) {
    let message = `The site answered ${response.status}`;
    try {
      const body = JSON.parse(response.content);
      const err = body.error || body;
      if (err && (err.message || err.detail)) message = String(err.message || err.detail);
    } catch (e) {
      // keep the status line
    }
    if (response.status === 401) throw new z.errors.RefreshAuthError(message);
    throw new z.errors.Error(message, `Http${response.status}`, response.status);
  }
  return response;
};

/** Calls one tool on the network's public read-only MCP endpoint and returns its structuredContent. */
const networkCall = async (z, tool, args) => {
  const response = await z.request({
    url: NETWORK_ENDPOINT,
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: tool, arguments: args } },
  });
  const body = response.data || {};
  if (body.error) throw new z.errors.Error(String(body.error.message || 'The request was refused'), 'Refused', 400);
  const result = body.result || {};
  const content = result.structuredContent;
  const toolError = content && content.error;
  if (result.isError || toolError) {
    throw new z.errors.Error(String((toolError && toolError.message) || 'The request was refused'), 'Refused', 400);
  }
  if (!content) {
    throw new z.errors.Error('The network sent an answer this integration does not understand', 'BadAnswer', 502);
  }
  return content;
};

/** A draft id from a previous step: refused if it could change the request path. */
const draftId = (z, raw) => {
  const id = String(raw || '').trim();
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) throw new z.errors.Error('Draft ID looks wrong', 'InvalidDraftId', 400);
  return id;
};

/** A network search row carries no id: the domain is the stable key (each company appears once). */
const withDomainId = (rows) => (rows || []).filter((r) => r && r.domain).map((r) => ({ id: r.domain, ...r }));

module.exports = { NETWORK_ENDPOINT, cleanSite, accountSite, addKey, checkResponse, networkCall, withDomainId, draftId };

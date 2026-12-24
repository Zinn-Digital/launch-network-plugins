import type {
  IDataObject,
  IExecuteFunctions,
  IHttpRequestMethods,
  IHttpRequestOptions,
  IPollFunctions,
  JsonObject,
} from "n8n-workflow";
import { NodeApiError, NodeOperationError } from "n8n-workflow";

export const NETWORK_API = "https://thelaunchdirectory.com/api/v1/network";

type Ctx = IExecuteFunctions | IPollFunctions;

/** Validates a bare domain such as "thelaunchdirectory.com" (no scheme, no path). */
export function cleanSite(raw: string): string | undefined {
  const site = (raw || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(site) ? site : undefined;
}

/**
 * Calls the network's public read-only REST API (https://thelaunchdirectory.com/api/v1/network/...): the sites, one
 * search over all of them, and launch plans. No key is needed; nothing is submitted or charged.
 */
export async function networkRequest(ctx: Ctx, path: string, qs: IDataObject): Promise<IDataObject> {
  const query: IDataObject = {};
  for (const [k, v] of Object.entries(qs)) {
    if (v === undefined || v === null || v === "") continue;
    query[k] = Array.isArray(v) ? v.join(",") : v;
  }
  const options: IHttpRequestOptions = {
    method: "GET",
    url: `${NETWORK_API}${path}`,
    headers: { accept: "application/json" },
    qs: query,
    json: true,
  };
  try {
    return (await ctx.helpers.httpRequest(options)) as IDataObject;
  } catch (error) {
    throw new NodeApiError(ctx.getNode(), error as JsonObject, {
      message: "The Launch Directory network refused or could not answer the request",
    });
  }
}

/** Calls one site's REST API (https://<site>/api/v1). With `auth`, the Launch Directory API credential signs it. */
export async function siteRequest(
  ctx: Ctx,
  site: string,
  method: IHttpRequestMethods,
  path: string,
  opts: { body?: IDataObject; qs?: IDataObject; auth?: boolean } = {},
): Promise<IDataObject> {
  const options: IHttpRequestOptions = {
    method,
    url: `https://${site}/api/v1${path}`,
    headers: { accept: "application/json" },
    json: true,
  };
  if (opts.body) options.body = opts.body;
  if (opts.qs) options.qs = opts.qs;
  try {
    if (opts.auth) {
      return (await ctx.helpers.httpRequestWithAuthentication.call(ctx, "launchDirectoryApi", options)) as IDataObject;
    }
    return (await ctx.helpers.httpRequest(options)) as IDataObject;
  } catch (error) {
    throw new NodeApiError(ctx.getNode(), error as JsonObject);
  }
}

/** The site a credentialed call goes to: the credential's own site, so a key is never sent to another domain. */
export async function credentialSite(ctx: Ctx): Promise<string> {
  const creds = await ctx.getCredentials("launchDirectoryApi");
  const site = cleanSite(String(creds.site ?? ""));
  if (!site) {
    throw new NodeOperationError(ctx.getNode(), "Set the credential's Site to a domain, e.g. thelaunchdirectory.com");
  }
  return site;
}

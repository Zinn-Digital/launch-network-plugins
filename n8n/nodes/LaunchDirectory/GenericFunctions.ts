import type {
  IDataObject,
  IExecuteFunctions,
  IHttpRequestMethods,
  IHttpRequestOptions,
  IPollFunctions,
  JsonObject,
} from "n8n-workflow";
import { NodeApiError, NodeOperationError } from "n8n-workflow";

export const NETWORK_ENDPOINT = "https://thelaunchdirectory.com/mcp/network";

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
 * Calls one tool on the network's public read-only MCP endpoint (JSON-RPC tools/call) and returns
 * its structuredContent. No key is needed; nothing is submitted or charged.
 */
export async function networkCall(ctx: Ctx, tool: string, args: IDataObject): Promise<IDataObject> {
  const options: IHttpRequestOptions = {
    method: "POST",
    url: NETWORK_ENDPOINT,
    headers: { accept: "application/json" },
    body: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: tool, arguments: args } },
    json: true,
  };
  let body: IDataObject;
  try {
    body = (await ctx.helpers.httpRequest(options)) as IDataObject;
  } catch (error) {
    throw new NodeApiError(ctx.getNode(), error as JsonObject, {
      message: "The Launch Directory network could not be reached",
    });
  }
  const rpcError = body.error as IDataObject | undefined;
  if (rpcError) {
    throw new NodeOperationError(ctx.getNode(), String(rpcError.message ?? "The request was refused"));
  }
  const result = (body.result ?? {}) as IDataObject;
  const content = result.structuredContent as IDataObject | undefined;
  const toolError = content?.error as IDataObject | undefined;
  if (result.isError || toolError) {
    throw new NodeOperationError(ctx.getNode(), String(toolError?.message ?? "The request was refused"));
  }
  if (!content) {
    throw new NodeOperationError(ctx.getNode(), "The network sent an answer this node does not understand");
  }
  return content;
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

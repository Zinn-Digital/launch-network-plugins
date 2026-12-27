import { createHmac, timingSafeEqual } from 'crypto';
import type {
	IDataObject,
	IExecuteFunctions,
	IHookFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const API_BASE = 'https://zinnhub.com/api/v1';
export const PAGE_SIZE = 100;
/** A signed call older (or newer) than this is refused, so a captured call cannot be replayed later. */
export const MAX_AGE_SECONDS = 300;

export async function zinnHubRequest(
	this: IExecuteFunctions | IHookFunctions,
	method: IHttpRequestMethods,
	path: string,
	body?: IDataObject,
	qs?: IDataObject,
): Promise<IDataObject> {
	const options: IHttpRequestOptions = { method, url: `${API_BASE}${path}`, json: true };
	if (body) options.body = body;
	if (qs) options.qs = qs;
	try {
		return (await this.helpers.httpRequestWithAuthentication.call(
			this,
			'zinnHubApi',
			options,
		)) as IDataObject;
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject);
	}
}

/** Asked with paged=1, every list of the API answers { items, page, pages }. Reads pages until `limit` rows are there (limit 0 = all) or the last page is read. */
export async function zinnHubList(
	this: IExecuteFunctions,
	path: string,
	limit: number,
	qs: IDataObject = {},
): Promise<IDataObject[]> {
	const out: IDataObject[] = [];
	for (let page = 1; ; page++) {
		const answer = await zinnHubRequest.call(this, 'GET', path, undefined, {
			...qs,
			paged: 1,
			page,
			limit: PAGE_SIZE,
		});
		const rows = (answer.items as IDataObject[] | undefined) ?? [];
		out.push(...rows);
		if (limit > 0 && out.length >= limit) return out.slice(0, limit);
		const pages = Number(answer.pages ?? 1);
		if (rows.length === 0 || page >= pages) return out;
	}
}

/** Checks `sha256=<hmac of "<timestamp>.<raw body>">` and the age of the call. Any doubt = false. */
export function signatureOk(
	secret: string,
	timestamp: unknown,
	signature: unknown,
	rawBody: string | Buffer,
	nowSeconds: number,
): boolean {
	if (!secret || typeof timestamp !== 'string' || typeof signature !== 'string') return false;
	if (!/^\d{1,12}$/.test(timestamp)) return false;
	if (Math.abs(nowSeconds - Number(timestamp)) > MAX_AGE_SECONDS) return false;
	const expected = Buffer.from(
		`sha256=${createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex')}`,
	);
	const given = Buffer.from(signature);
	return given.length === expected.length && timingSafeEqual(given, expected);
}

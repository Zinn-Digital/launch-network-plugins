// Runs the built node against a stand-in for the n8n helpers and a small in-memory copy of the API contract.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const require = createRequire(import.meta.url);
const { ZinnHub } = require('../dist/nodes/ZinnHub/ZinnHub.node.js');
const { ZinnHubTrigger } = require('../dist/nodes/ZinnHub/ZinnHubTrigger.node.js');
const { signatureOk } = require('../dist/nodes/ZinnHub/shared.js');

const NODE = { name: 'Zinn Hub', type: 'zinnHub', typeVersion: 1, position: [0, 0], parameters: {}, id: '1' };

function context(params, answer, extra = {}) {
	const calls = [];
	return {
		calls,
		getNode: () => NODE,
		getInputData: () => extra.items ?? [{ json: {} }],
		continueOnFail: () => extra.continueOnFail ?? false,
		getNodeParameter(name, ...rest) {
			if (name in params) return params[name];
			const fallback = typeof rest[0] === 'number' ? rest[1] : rest[0];
			if (fallback === undefined) throw new Error(`parameter ${name} was asked for but is not shown`);
			return fallback;
		},
		helpers: {
			returnJsonArray: (d) => [{ json: d }],
			async httpRequestWithAuthentication(credential, options) {
				calls.push({ credential, ...options });
				return answer(options);
			},
		},
		...extra.more,
	};
}
const run = (ctx) => new ZinnHub().execute.call(ctx);

test('a list reads pages up to the limit and stops', async () => {
	const ctx = context(
		{ resource: 'order', operation: 'getAll', returnAll: false, limit: 150, role: 'buyer', filters: { q: ' logo ' } },
		({ qs }) => ({ items: Array.from({ length: 100 }, (_, i) => ({ number: qs.page * 1000 + i })), page: qs.page, pages: 9 }),
	);
	const [rows] = await run(ctx);
	assert.equal(rows.length, 150);
	assert.equal(ctx.calls.length, 2);
	assert.equal(ctx.calls[0].url, 'https://zinnhub.com/api/v1/orders/');
	assert.deepEqual(ctx.calls[1].qs, { as: 'buyer', q: 'logo', paged: 1, page: 2, limit: 100 });
	assert.equal(ctx.calls[0].credential, 'zinnHubApi');
});

test('a value from an expression: limit 0 is not "all", a number is sent as text', async () => {
	const list = context({ resource: 'job', operation: 'getAll', returnAll: false, limit: 0 }, () => ({ items: [{ id: 1 }, { id: 2 }], pages: 9 }));
	assert.equal((await run(list))[0].length, 1);
	assert.equal(list.calls.length, 1);
	const reply = context({ resource: 'conversation', operation: 'reply', id: 7, text: 2027 }, () => ({ ok: true }));
	await run(reply);
	assert.deepEqual(reply.calls[0].body, { text: '2027' });
	const draft = context({ resource: 'listing', operation: 'createDraft', title: 404 }, () => ({ id: 1 }));
	await run(draft);
	assert.deepEqual(draft.calls[0].body, { title: '404' });
});

test('return all stops at the last page, and at once when the server gives no page count', async () => {
	const params = { resource: 'job', operation: 'getAll', returnAll: true };
	const paged = context(params, ({ qs }) => ({ items: [{ id: qs.page }], pages: 3 }));
	assert.deepEqual((await run(paged))[0].map((r) => r.json.id), [1, 2, 3]);
	const plain = context(params, () => ({ items: [{ id: 1 }] }));
	assert.equal((await run(plain))[0].length, 1);
	assert.equal(plain.calls.length, 1);
});

test('reply and draft send exactly what the user typed, to the right address', async () => {
	const reply = context({ resource: 'conversation', operation: 'reply', id: '12', text: 'Hello' }, () => ({ id: 5 }));
	await run(reply);
	assert.equal(reply.calls[0].method, 'POST');
	assert.equal(reply.calls[0].url, 'https://zinnhub.com/api/v1/messages/12/reply/');
	assert.deepEqual(reply.calls[0].body, { text: 'Hello' });
	const draft = context({ resource: 'listing', operation: 'createDraft', title: ' A logo ' }, () => ({ id: 6 }));
	await run(draft);
	assert.equal(draft.calls[0].url, 'https://zinnhub.com/api/v1/listings/drafts/');
	assert.deepEqual(draft.calls[0].body, { title: 'A logo' });
});

test('an ID that is not a number never becomes part of an address', async () => {
	const ctx = context({ resource: 'order', operation: 'get', id: '../webhooks' }, () => ({}));
	await assert.rejects(run(ctx), /must be a number/);
	assert.equal(ctx.calls.length, 0);
});

test('continue on fail keeps the good items and links each row to its input', async () => {
	let n = 0;
	const ctx = context(
		{ resource: 'order', operation: 'get', id: '7' },
		() => {
			if (n++ === 0) throw Object.assign(new Error('nope'), { httpCode: '404' });
			return { number: 7 };
		},
		{ items: [{ json: {} }, { json: {} }], continueOnFail: true },
	);
	const [rows] = await run(ctx);
	assert.ok(rows[0].json.error);
	assert.deepEqual(rows[1], { json: { number: 7 }, pairedItem: { item: 1 } });
});

test('no operation buys, pays, refunds, publishes, cancels or accepts', () => {
	const values = new ZinnHub().description.properties
		.filter((p) => p.name === 'operation')
		.flatMap((p) => p.options.map((o) => o.value));
	assert.deepEqual([...new Set(values)].sort(), ['createDraft', 'get', 'getAll', 'reply']);
});

const NOW = 1_800_000_000;
const sign = (secret, ts, body) => `sha256=${createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex')}`;

test('signature: only the right secret, body and time pass', () => {
	const ts = String(NOW);
	const good = sign('s1', ts, '{"a":1}');
	assert.equal(signatureOk('s1', ts, good, Buffer.from('{"a":1}'), NOW), true);
	assert.equal(signatureOk('s1', ts, good, '{"a":2}', NOW), false);
	assert.equal(signatureOk('s2', ts, good, '{"a":1}', NOW), false);
	assert.equal(signatureOk('', ts, sign('', ts, '{"a":1}'), '{"a":1}', NOW), false);
	assert.equal(signatureOk('s1', ts, good, '{"a":1}', NOW + 301), false);
	assert.equal(signatureOk('s1', undefined, good, '{"a":1}', NOW), false);
	assert.equal(signatureOk('s1', ts, 'sha256=x', '{"a":1}', NOW), false);
});

const URL_ = 'https://n8n.example/webhook/1';
function hook(params, answer, data = {}) {
	return context(params, answer, {
		more: { getWorkflowStaticData: () => data, getNodeWebhookUrl: () => URL_, data },
	});
}
const methods = new ZinnHubTrigger().webhookMethods.default;

test('subscribe, find again, unsubscribe', async () => {
	const params = { event: 'order.created', role: 'seller' };
	const ctx = hook(params, ({ method }) =>
		method === 'POST'
			? { id: 9, secret: 's1' }
			: { items: [{ id: 9, url: URL_, event: 'order.created', role: 'seller' }] },
	);
	assert.equal(await methods.checkExists.call(ctx), false);
	assert.equal(ctx.calls.length, 0);
	await methods.create.call(ctx);
	assert.deepEqual(ctx.calls[0].body, { event: 'order.created', url: URL_, role: 'seller' });
	assert.equal(await methods.checkExists.call(ctx), true);
	params.role = 'buyer'; // the user changed the setting: the old subscription no longer fits
	assert.equal(await methods.checkExists.call(ctx), false);
	assert.equal(await methods.delete.call(ctx), true);
	assert.equal(ctx.calls.at(-1).url, 'https://zinnhub.com/api/v1/webhooks/9/');
	assert.deepEqual(ctx.data, {});
});

test('an event without a role sends none, and a missing secret is an error', async () => {
	const ctx = hook({ event: 'message.received' }, () => ({ id: 9 }));
	await assert.rejects(methods.create.call(ctx), /did not confirm/);
	assert.deepEqual(ctx.calls[0].body, { event: 'message.received', url: URL_ });
});

test('unsubscribe: gone already is fine, a failure keeps the record', async () => {
	const fail = (httpCode) => () => {
		throw Object.assign(new Error('x'), { httpCode, statusCode: Number(httpCode) });
	};
	const gone = hook({}, fail('404'), { webhookId: 9, secret: 's1' });
	assert.equal(await methods.delete.call(gone), true);
	assert.deepEqual(gone.data, {});
	const down = hook({}, fail('503'), { webhookId: 9, secret: 's1' });
	assert.equal(await methods.delete.call(down), false);
	assert.equal(down.data.webhookId, 9);
});

function incoming(secret, body, { tamper = false } = {}) {
	const raw = JSON.stringify(body);
	const ts = String(Math.floor(Date.now() / 1000));
	const reply = {};
	const response = { status: (c) => ((reply.status = c), response), json: (j) => ((reply.json = j), response) };
	return {
		reply,
		ctx: {
			getHeaderData: () => ({ 'x-zinn-timestamp': ts, 'x-zinn-signature': sign(secret, ts, raw) }),
			getRequestObject: () => ({ rawBody: Buffer.from(tamper ? `${raw} ` : raw) }),
			getResponseObject: () => response,
			getBodyData: () => body,
			getWorkflowStaticData: () => ({ secret: 's1' }),
			helpers: { returnJsonArray: (d) => [{ json: d }] },
		},
	};
}

test('a signed call starts the workflow; a forged or changed one gets 401 and starts nothing', async () => {
	const trigger = new ZinnHubTrigger();
	const body = { id: 'e1', event: 'order.created', data: { number: 1 } };
	const good = incoming('s1', body);
	assert.deepEqual(await trigger.webhook.call(good.ctx), { workflowData: [[{ json: body }]] });
	for (const bad of [incoming('other', body), incoming('s1', body, { tamper: true })]) {
		assert.deepEqual(await trigger.webhook.call(bad.ctx), { noWebhookResponse: true });
		assert.equal(bad.reply.status, 401);
	}
});

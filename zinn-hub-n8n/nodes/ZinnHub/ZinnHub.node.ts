import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { zinnHubList, zinnHubRequest } from './shared';

const PATHS: Record<string, string> = {
	conversation: '/messages/',
	job: '/jobs/',
	listing: '/listings/',
	order: '/orders/',
};

export class ZinnHub implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Zinn Hub',
		name: 'zinnHub',
		icon: { light: 'file:zinnhub.svg', dark: 'file:zinnhub.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Read orders, listings, conversations and jobs, reply to messages and create listing drafts',
		defaults: { name: 'Zinn Hub' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'zinnHubApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				default: 'order',
				options: [
					{ name: 'Conversation', value: 'conversation' },
					{ name: 'Job', value: 'job' },
					{ name: 'Listing', value: 'listing' },
					{ name: 'Order', value: 'order' },
				],
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				default: 'getAll',
				displayOptions: { show: { resource: ['conversation'] } },
				options: [
					{ name: 'Get', value: 'get', action: 'Get a conversation', description: 'Read one conversation' },
					{
						name: 'Get Many',
						value: 'getAll',
						action: 'Get many conversations',
						description: 'List your conversations',
					},
					{
						name: 'Reply',
						value: 'reply',
						action: 'Reply to a conversation',
						description: 'Send a message in an existing conversation',
					},
				],
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				default: 'getAll',
				displayOptions: { show: { resource: ['job'] } },
				options: [
					{ name: 'Get Many', value: 'getAll', action: 'Get many jobs', description: 'Search open jobs' },
				],
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				default: 'getAll',
				displayOptions: { show: { resource: ['listing'] } },
				options: [
					{
						name: 'Create Draft',
						value: 'createDraft',
						action: 'Create a listing draft',
						description: 'Save a new listing as a draft that only you can see',
					},
					{ name: 'Get', value: 'get', action: 'Get a listing', description: 'Read one of your listings' },
					{ name: 'Get Many', value: 'getAll', action: 'Get many listings', description: 'List your listings' },
				],
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				default: 'getAll',
				displayOptions: { show: { resource: ['order'] } },
				options: [
					{ name: 'Get', value: 'get', action: 'Get an order', description: 'Read one order' },
					{ name: 'Get Many', value: 'getAll', action: 'Get many orders', description: 'List your orders' },
				],
			},
			{
				displayName: 'ID',
				name: 'id',
				type: 'string',
				required: true,
				default: '',
				description: 'The order number, or the ID of the listing or conversation',
				displayOptions: {
					show: { resource: ['conversation', 'listing', 'order'], operation: ['get', 'reply'] },
				},
			},
			{
				displayName: 'Message',
				name: 'text',
				type: 'string',
				typeOptions: { rows: 4 },
				required: true,
				default: '',
				description: 'The text to send. The same message checks apply as on the website.',
				displayOptions: { show: { resource: ['conversation'], operation: ['reply'] } },
			},
			{
				displayName: 'Title',
				name: 'title',
				type: 'string',
				required: true,
				default: '',
				description: 'The title of the draft. You finish and publish it on Zinn Hub.',
				displayOptions: { show: { resource: ['listing'], operation: ['createDraft'] } },
			},
			{
				displayName: 'My Role',
				name: 'role',
				type: 'options',
				required: true,
				default: 'seller',
				description: 'Whether to list orders you sell or orders you buy',
				options: [
					{ name: 'Buyer', value: 'buyer' },
					{ name: 'Seller', value: 'seller' },
				],
				displayOptions: { show: { resource: ['order'], operation: ['getAll'] } },
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				options: [
					{
						displayName: 'Search',
						name: 'q',
						type: 'string',
						default: '',
						description: 'Words to look for',
					},
				],
				displayOptions: { show: { resource: ['job', 'order'], operation: ['getAll'] } },
			},
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				description: 'Whether to return all results or only up to a given limit',
				displayOptions: { show: { operation: ['getAll'] } },
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 50,
				description: 'Max number of results to return',
				displayOptions: { show: { operation: ['getAll'], returnAll: [false] } },
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				let rows: IDataObject[];
				if (operation === 'getAll') {
					const all = this.getNodeParameter('returnAll', i) as boolean;
					// an expression can give 0 or text: only Return All may read everything
					const limit = all ? 0 : Math.max(1, Math.floor(Number(this.getNodeParameter('limit', i))) || 1);
					const qs: IDataObject = {};
					if (resource === 'order') qs.as = this.getNodeParameter('role', i) as string;
					if (resource === 'order' || resource === 'job') {
						const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
						const q = String(filters.q ?? '').trim();
						if (q) qs.q = q;
					}
					rows = await zinnHubList.call(this, PATHS[resource], limit, qs);
				} else if (operation === 'createDraft') {
					const title = String(this.getNodeParameter('title', i) ?? '').trim();
					rows = [await zinnHubRequest.call(this, 'POST', '/listings/drafts/', { title })];
				} else {
					const id = String(this.getNodeParameter('id', i)).trim();
					if (!/^\d{1,18}$/.test(id)) {
						throw new NodeOperationError(this.getNode(), 'The ID must be a number', { itemIndex: i });
					}
					const path = `${PATHS[resource]}${id}/`;
					rows = [
						operation === 'reply'
							? await zinnHubRequest.call(this, 'POST', `${path}reply/`, {
									text: String(this.getNodeParameter('text', i) ?? ''),
								})
							: await zinnHubRequest.call(this, 'GET', path),
					];
				}
				out.push(...rows.map((json) => ({ json, pairedItem: { item: i } })));
			} catch (error) {
				if (!this.continueOnFail()) {
					throw error instanceof NodeOperationError
						? new NodeOperationError(this.getNode(), error, { itemIndex: i })
						: new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
				}
				out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
			}
		}
		return [out];
	}
}

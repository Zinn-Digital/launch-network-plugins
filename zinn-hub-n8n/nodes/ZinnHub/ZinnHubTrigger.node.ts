import type {
	IDataObject,
	IHookFunctions,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { signatureOk, zinnHubRequest } from './shared';

export class ZinnHubTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Zinn Hub Trigger',
		name: 'zinnHubTrigger',
		icon: { light: 'file:zinnhub.svg', dark: 'file:zinnhub.dark.svg' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when something happens in your Zinn Hub account',
		defaults: { name: 'Zinn Hub Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'zinnHubApi', required: true }],
		webhooks: [{ name: 'default', httpMethod: 'POST', responseMode: 'onReceived', path: 'webhook' }],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				noDataExpression: true,
				default: 'order.created',
				options: [
					{ name: 'Job Matched', value: 'job.matched', description: 'A new job fits one of your job alerts' },
					{ name: 'Message Received', value: 'message.received', description: 'Someone wrote to you' },
					{ name: 'Order Cancelled', value: 'order.cancelled', description: 'An order was cancelled' },
					{ name: 'Order Completed', value: 'order.completed', description: 'A delivery was accepted' },
					{ name: 'Order Created', value: 'order.created', description: 'A new order was paid' },
					{ name: 'Order Delivered', value: 'order.delivered', description: 'The seller delivered an order' },
					{
						name: 'Revision Requested',
						value: 'order.revision_requested',
						description: 'The buyer asked for a change',
					},
				],
			},
			{
				displayName: 'My Role',
				name: 'role',
				type: 'options',
				required: true,
				default: 'seller',
				description: 'Whether to listen to orders you sell or orders you buy',
				options: [
					{ name: 'Buyer', value: 'buyer' },
					{ name: 'Seller', value: 'seller' },
				],
				displayOptions: {
					show: {
						event: [
							'order.created',
							'order.delivered',
							'order.revision_requested',
							'order.completed',
							'order.cancelled',
						],
					},
				},
			},
		],
		usableAsTool: undefined,
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (!data.webhookId || !data.secret) return false;
				const answer = await zinnHubRequest.call(this, 'GET', '/webhooks/');
				const url = this.getNodeWebhookUrl('default');
				const event = this.getNodeParameter('event') as string;
				const role = event.startsWith('order.') ? (this.getNodeParameter('role') as string) : '';
				return ((answer.items as IDataObject[] | undefined) ?? []).some(
					(w) =>
						String(w.id) === String(data.webhookId) &&
						w.url === url &&
						w.event === event &&
						String(w.role ?? '') === role,
				);
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const event = this.getNodeParameter('event') as string;
				const body: IDataObject = { event, url: this.getNodeWebhookUrl('default') };
				if (event.startsWith('order.')) body.role = this.getNodeParameter('role') as string;
				const answer = await zinnHubRequest.call(this, 'POST', '/webhooks/', body);
				if (!answer.id || !answer.secret) {
					throw new NodeOperationError(this.getNode(), 'Zinn Hub did not confirm the subscription');
				}
				const data = this.getWorkflowStaticData('node');
				data.webhookId = answer.id;
				data.secret = answer.secret;
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const data = this.getWorkflowStaticData('node');
				if (data.webhookId) {
					try {
						await zinnHubRequest.call(this, 'DELETE', `/webhooks/${data.webhookId}/`);
					} catch (error) {
						// already gone on Zinn Hub = what we want; anything else leaves the subscription on record
						if (String((error as { httpCode?: unknown }).httpCode) !== '404') return false;
					}
				}
				delete data.webhookId;
				delete data.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const headers = this.getHeaderData();
		const request = this.getRequestObject();
		const secret = String(this.getWorkflowStaticData('node').secret ?? '');
		const ok =
			request.rawBody !== undefined &&
			signatureOk(
				secret,
				headers['x-zinn-timestamp'],
				headers['x-zinn-signature'],
				request.rawBody,
				Math.floor(Date.now() / 1000),
			);
		if (!ok) {
			this.getResponseObject().status(401).json({ message: 'Invalid signature' });
			return { noWebhookResponse: true };
		}
		return { workflowData: [this.helpers.returnJsonArray(this.getBodyData())] };
	}
}

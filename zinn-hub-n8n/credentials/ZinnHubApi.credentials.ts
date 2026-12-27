import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class ZinnHubApi implements ICredentialType {
	name = 'zinnHubApi';

	displayName = 'Zinn Hub API';

	icon: Icon = { light: 'file:../nodes/ZinnHub/zinnhub.svg', dark: 'file:../nodes/ZinnHub/zinnhub.dark.svg' };

	documentationUrl = 'https://github.com/Zinn-Digital/launch-network-plugins/tree/main/zinn-hub-n8n#credentials';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
			description:
				'Create a key in your Zinn Hub account under API keys and tick only the permissions this workflow needs',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: { headers: { Authorization: '=Bearer {{$credentials.apiKey}}' } },
	};

	test: ICredentialTestRequest = {
		request: { baseURL: 'https://zinnhub.com/api/v1', url: '/', method: 'GET' },
	};
}

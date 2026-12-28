import type { IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, INodeProperties } from "n8n-workflow";

export class LaunchDirectoryApi implements ICredentialType {
  name = "launchDirectoryApi";

  displayName = "Launch Directory API";

  documentationUrl = "https://thelaunchdirectory.com/developers";

  icon = { light: "file:launchdirectory.svg", dark: "file:launchdirectory.dark.svg" } as const;

  properties: INodeProperties[] = [
    {
      displayName: "Site",
      name: "site",
      type: "string",
      default: "thelaunchdirectory.com",
      placeholder: "thelaunchdirectory.com",
      description:
        "The network site the key belongs to (its domain). Every site in The Launch Directory network has its own API and its own keys.",
    },
    {
      displayName: "API Key",
      name: "apiKey",
      type: "string",
      typeOptions: { password: true },
      default: "",
      description: "A personal API key from the site's Account > Developers page (/account/developers)",
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: "generic",
    properties: {
      headers: {
        Authorization: "=Bearer {{$credentials.apiKey}}",
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: "=https://{{$credentials.site}}/api/v1",
      url: "/me",
    },
  };
}

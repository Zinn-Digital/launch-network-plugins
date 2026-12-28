import type {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from "n8n-workflow";
import { NodeConnectionTypes, NodeOperationError } from "n8n-workflow";
import { cleanSite, credentialSite, networkRequest, siteRequest } from "./GenericFunctions";

const SITE_KEYS = /^[a-z0-9][a-z0-9-]{0,39}$/;

function siteKeys(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);
}

export class LaunchDirectory implements INodeType {
  description: INodeTypeDescription = {
    displayName: "Launch Directory Network",
    name: "launchDirectory",
    icon: { light: "file:launchdirectory.svg", dark: "file:launchdirectory.dark.svg" },
    group: ["transform"],
    version: 1,
    subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
    description:
      "Search new product launches on all 52 sites of The Launch Directory network, read a site's launch feed and submit a product",
    defaults: { name: "Launch Directory Network" },
    usableAsTool: true,
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    credentials: [
      {
        name: "launchDirectoryApi",
        required: true,
        displayOptions: { show: { resource: ["draft"] } },
      },
    ],
    properties: [
      {
        displayName: "Resource",
        name: "resource",
        type: "options",
        noDataExpression: true,
        options: [
          { name: "Launch", value: "launch" },
          { name: "Network Site", value: "site" },
          { name: "Submission (Draft)", value: "draft" },
        ],
        default: "launch",
      },
      // ---- launch
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["launch"] } },
        options: [
          {
            name: "Search the Network",
            value: "search",
            action: "Search launches on every network site",
            description: "Full-text search over the live launches of all network sites at once",
          },
          {
            name: "Get a Site's Feed",
            value: "feed",
            action: "Get the launch feed of a site",
            description: "One site's launches: today, this week, trending, most voted, recent and more",
          },
        ],
        default: "search",
      },
      {
        displayName: "Limit",
        name: "limit",
        type: "number",
        typeOptions: { minValue: 1, maxValue: 50 },
        default: 50,
        description: "Max number of results to return",
        displayOptions: { show: { resource: ["launch"], operation: ["search"] } },
      },
      {
        displayName: "Additional Fields",
        name: "additionalFields",
        type: "collection",
        placeholder: "Add Field",
        default: {},
        displayOptions: { show: { resource: ["launch"], operation: ["search"] } },
        options: [
          {
            displayName: "Search Words",
            name: "q",
            type: "string",
            default: "",
            placeholder: "invoice software",
            description: "Leave empty to browse the newest or most voted launches",
          },
          {
            displayName: "Site Keys",
            name: "sites",
            type: "string",
            default: "",
            placeholder: "launchdir, beast",
            description: "Comma-separated site keys to limit the search to (from Network Site > List). Empty = every site.",
          },
          {
            displayName: "Sort",
            name: "sort",
            type: "options",
            options: [
              { name: "Best Match", value: "relevance" },
              { name: "Newest", value: "newest" },
              { name: "Most Voted", value: "votes" },
            ],
            default: "relevance",
          },
        ],
      },
      {
        displayName: "Site",
        name: "site",
        type: "string",
        required: true,
        default: "thelaunchdirectory.com",
        description: "The network site's domain",
        displayOptions: { show: { resource: ["launch"], operation: ["feed"] } },
      },
      {
        displayName: "Section",
        name: "section",
        type: "options",
        required: true,
        options: [
          { name: "Most Followed", value: "most-followed" },
          { name: "Most Viewed", value: "most-viewed" },
          { name: "Most Voted", value: "most-voted" },
          { name: "Recent", value: "recent" },
          { name: "This Week", value: "this-week" },
          { name: "Today", value: "today" },
          { name: "Trending", value: "trending" },
          { name: "Upcoming", value: "upcoming" },
        ],
        default: "this-week",
        displayOptions: { show: { resource: ["launch"], operation: ["feed"] } },
      },
      {
        displayName: "Additional Fields",
        name: "additionalFields",
        type: "collection",
        placeholder: "Add Field",
        default: {},
        displayOptions: { show: { resource: ["launch"], operation: ["feed"] } },
        options: [
          {
            displayName: "Per Page",
            name: "perPage",
            type: "number",
            typeOptions: { minValue: 1, maxValue: 100 },
            default: 20,
          },
        ],
      },
      // ---- site
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["site"] } },
        options: [
          {
            name: "List",
            value: "list",
            action: "List the launch sites of the network",
            description: "Every site with its key, address, live listings and submit page",
          },
          {
            name: "Plan a Launch",
            value: "plan",
            action: "Plan a launch on network sites",
            description:
              "Pre-filled submit pages for a product on one or many sites. Nothing is submitted or charged.",
          },
        ],
        default: "list",
      },
      {
        displayName: "Additional Fields",
        name: "additionalFields",
        type: "collection",
        placeholder: "Add Field",
        default: {},
        displayOptions: { show: { resource: ["site"], operation: ["list"] } },
        options: [
          {
            displayName: "Filter",
            name: "filter",
            type: "string",
            default: "",
            placeholder: "saas",
            description: "Words in the site's name, tagline or domain",
          },
        ],
      },
      {
        displayName: "Product Website",
        name: "url",
        type: "string",
        required: true,
        default: "",
        placeholder: "https://example.com",
        displayOptions: { show: { resource: ["site"], operation: ["plan"] } },
      },
      {
        displayName: "Additional Fields",
        name: "additionalFields",
        type: "collection",
        placeholder: "Add Field",
        default: {},
        displayOptions: { show: { resource: ["site"], operation: ["plan"] } },
        options: [
          {
            displayName: "Site Keys",
            name: "sites",
            type: "string",
            default: "all",
            description: 'Comma-separated site keys, or "all"',
          },
        ],
      },
      // ---- draft
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        displayOptions: { show: { resource: ["draft"] } },
        options: [
          {
            name: "Create From URL",
            value: "create",
            action: "Start a submission from a website URL",
            description:
              "An AI drafts the profile from the product's own website in about a minute. Nothing is published or charged.",
          },
          { name: "Get", value: "get", action: "Get a draft", description: "Read a draft and its status" },
          {
            name: "Submit",
            value: "submit",
            action: "Turn a ready draft into your listing",
            description: "Saves the ready draft as your listing (not published yet; nothing is charged)",
          },
        ],
        default: "create",
      },
      {
        displayName: "Product Website",
        name: "draftUrl",
        type: "string",
        required: true,
        default: "",
        placeholder: "https://example.com",
        displayOptions: { show: { resource: ["draft"], operation: ["create"] } },
      },
      {
        displayName: "Draft ID",
        name: "draftId",
        type: "string",
        required: true,
        default: "",
        displayOptions: { show: { resource: ["draft"], operation: ["get", "submit"] } },
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const out: INodeExecutionData[] = [];
    for (let i = 0; i < items.length; i++) {
      try {
        const resource = this.getNodeParameter("resource", i) as string;
        const operation = this.getNodeParameter("operation", i) as string;
        // Optional fields live in one collection; a field the user did not add keeps its default here.
        const extra = this.getNodeParameter("additionalFields", i, {}) as IDataObject;
        let rows: IDataObject[] = [];
        if (resource === "launch" && operation === "search") {
          const args: IDataObject = {
            q: String(extra.q ?? "").trim().slice(0, 200),
            sort: (extra.sort as string) || "relevance",
            limit: this.getNodeParameter("limit", i) as number,
          };
          const keys = siteKeys(String(extra.sites ?? ""));
          if (keys.some((k) => !SITE_KEYS.test(k))) {
            throw new NodeOperationError(this.getNode(), "Site keys are lowercase letters, digits and dashes", {
              itemIndex: i,
            });
          }
          if (keys.length) args.sites = keys;
          const res = await networkRequest(this, "/search", args);
          rows = (res.items as IDataObject[]) ?? [];
        } else if (resource === "launch" && operation === "feed") {
          const site = cleanSite(this.getNodeParameter("site", i) as string);
          if (!site) {
            throw new NodeOperationError(this.getNode(), "Site must be a domain, e.g. thelaunchdirectory.com", {
              itemIndex: i,
            });
          }
          const res = await siteRequest(this, site, "GET", "/launches", {
            qs: {
              section: this.getNodeParameter("section", i) as string,
              per_page: (extra.perPage as number) || 20,
            },
          });
          rows = (res.items as IDataObject[]) ?? [];
        } else if (resource === "site" && operation === "list") {
          const q = String(extra.filter ?? "").trim();
          const res = await networkRequest(this, "/sites", q ? { q } : {});
          rows = (res.sites as IDataObject[]) ?? [];
        } else if (resource === "site" && operation === "plan") {
          const keys = siteKeys(String(extra.sites ?? "all"));
          const res = await networkRequest(this, "/plan", {
            url: (this.getNodeParameter("url", i) as string).trim(),
            sites: keys.length ? keys : ["all"],
          });
          rows = [res];
        } else if (resource === "draft") {
          const site = await credentialSite(this);
          if (operation === "create") {
            const url = (this.getNodeParameter("draftUrl", i) as string).trim();
            rows = [await siteRequest(this, site, "POST", "/drafts", { body: { url }, auth: true })];
          } else {
            const id = encodeURIComponent((this.getNodeParameter("draftId", i) as string).trim());
            rows =
              operation === "get"
                ? [await siteRequest(this, site, "GET", `/drafts/${id}`, { auth: true })]
                : [await siteRequest(this, site, "POST", `/drafts/${id}/submit`, { auth: true })];
          }
        } else {
          throw new NodeOperationError(this.getNode(), `Unknown operation ${resource}/${operation}`, { itemIndex: i });
        }
        for (const row of rows) out.push({ json: row, pairedItem: { item: i } });
      } catch (error) {
        if (this.continueOnFail()) {
          out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
          continue;
        }
        throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
      }
    }
    return [out];
  }
}

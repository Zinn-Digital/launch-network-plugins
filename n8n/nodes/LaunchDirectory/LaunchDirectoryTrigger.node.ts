import type { IDataObject, INodeExecutionData, INodeType, INodeTypeDescription, IPollFunctions } from "n8n-workflow";
import { NodeConnectionTypes, NodeOperationError } from "n8n-workflow";
import { cleanSite, networkRequest, siteRequest } from "./GenericFunctions";

const SEEN_CAP = 1000;

/** A stable key per launch so a launch fires once, however often it is polled. */
export function launchKey(scope: string, item: IDataObject): string {
  if (scope === "site") return `id:${String(item.id ?? item.slug ?? item.url)}`;
  const found = (item.found_on as IDataObject[] | undefined) ?? [];
  return `net:${String(item.domain ?? found[0]?.url ?? item.name)}`;
}

/** Returns the items not seen before (oldest first) and the updated seen list (newest kept, capped). */
export function newSince(
  scope: string,
  items: IDataObject[],
  seen: string[] | undefined,
): { fresh: IDataObject[]; seen: string[] } {
  const keys = items.map((it) => launchKey(scope, it));
  if (seen === undefined) {
    // First poll after activation: remember what is there, fire nothing.
    return { fresh: [], seen: keys.slice(0, SEEN_CAP) };
  }
  const known = new Set(seen);
  const fresh = items.filter((_it, idx) => !known.has(keys[idx])).reverse();
  const merged = [...keys.filter((k) => !known.has(k)), ...seen];
  return { fresh, seen: Array.from(new Set(merged)).slice(0, SEEN_CAP) };
}

export class LaunchDirectoryTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: "Launch Directory Network Trigger",
    name: "launchDirectoryTrigger",
    icon: { light: "file:launchdirectory.svg", dark: "file:launchdirectory.dark.svg" },
    group: ["trigger"],
    version: 1,
    subtitle: '={{"New launch: " + $parameter["scope"]}}',
    description: "Starts a workflow when a new product launch goes live on a network site, or on any of them",
    defaults: { name: "Launch Directory Network Trigger" },
    polling: true,
    inputs: [],
    outputs: [NodeConnectionTypes.Main],
    properties: [
      {
        displayName: "Watch",
        name: "scope",
        type: "options",
        required: true,
        options: [
          { name: "One Site", value: "site", description: "New launches on one network site" },
          { name: "Every Network Site", value: "network", description: "New launches on any of the 52 sites" },
        ],
        default: "site",
      },
      {
        displayName: "Site",
        name: "site",
        type: "string",
        required: true,
        default: "thelaunchdirectory.com",
        description: "The network site's domain",
        displayOptions: { show: { scope: ["site"] } },
      },
      {
        displayName: "Additional Fields",
        name: "additionalFields",
        type: "collection",
        placeholder: "Add Field",
        default: {},
        displayOptions: { show: { scope: ["network"] } },
        options: [
          {
            displayName: "Only Launches Matching",
            name: "q",
            type: "string",
            default: "",
            placeholder: "ai",
            description: "Optional search words; empty = every new launch",
          },
        ],
      },
    ],
  };

  async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
    const scope = this.getNodeParameter("scope") as string;
    let items: IDataObject[];
    if (scope === "site") {
      const site = cleanSite(this.getNodeParameter("site") as string);
      if (!site) throw new NodeOperationError(this.getNode(), "Site must be a domain, e.g. thelaunchdirectory.com");
      const res = await siteRequest(this, site, "GET", "/launches", { qs: { section: "recent", per_page: 50 } });
      items = (res.items as IDataObject[]) ?? [];
    } else {
      const extra = this.getNodeParameter("additionalFields", {}) as IDataObject;
      const q = String(extra.q ?? "").trim().slice(0, 200);
      const res = await networkRequest(this, "/search", { q, sort: "newest", limit: 50 });
      items = (res.items as IDataObject[]) ?? [];
    }
    if (this.getMode() === "manual") {
      return items.length ? [this.helpers.returnJsonArray(items.slice(0, 1))] : null;
    }
    const data = this.getWorkflowStaticData("node");
    const { fresh, seen } = newSince(scope, items, data.seen as string[] | undefined);
    data.seen = seen;
    return fresh.length ? [this.helpers.returnJsonArray(fresh)] : null;
  }
}

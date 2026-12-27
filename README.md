# The Launch Directory network: plugins for AI agents

Search new product launches on all 52 sites of [The Launch Directory](https://thelaunchdirectory.com) network at once, and plan a product launch on one site or many, from your AI agent. The plugins connect the network MCP server (`https://thelaunchdirectory.com/mcp/network`): read-only, no sign-in, no key.

Tools: `list_network_sites`, `search_network`, `plan_network_submission`. Nothing is ever submitted for you: the plan gives you each site's submit page, already filled with your product URL.

## Claude Code

```
/plugin marketplace add Zinn-Digital/launch-network-plugins
/plugin install launch-network@launch-network
```

Then run `/launch-network:search ai writing tools` or `/launch-network:plan https://your-product.com`.

Without the plugin: `claude mcp add --transport http launch-network https://thelaunchdirectory.com/mcp/network`

## Gemini CLI

```
gemini extensions install https://github.com/Zinn-Digital/launch-network-plugins
```

## Raycast

`raycast/` is the Raycast extension "Launch Directory Network" (Search Launches, Browse Launch Sites, Plan Launch).
It calls the same public read-only endpoint and needs no key. Build it with `npm install && npm run build` in that
folder. The Raycast extension is MIT licensed, as the Raycast Store requires.

## n8n

`n8n/` is the community node package `@zinn-digital/n8n-nodes-launch-directory` (npm): a polling trigger for new
launches on one site or the whole network, and an action node (search the network, a site's feed, list sites, plan a
launch, and submit a product with a site API key). Install it in n8n under Settings > Community Nodes. MIT licensed.

## n8n for Zinn Hub

`zinn-hub-n8n/` is the community node package `@zinn-digital/n8n-nodes-zinn-hub` (npm) for
[Zinn Hub](https://zinnhub.com): start workflows from orders, messages and job matches, reply in a conversation and
save listing drafts. It needs a Zinn Hub API key. MIT licensed.

## Everything else

Claude (claude.ai connector directory: "The Launch Directory Network"), Cursor, VS Code and any MCP client: https://thelaunchdirectory.com/developers/mcp#network

---

Credit: Neil Lock — CEO, Zinn Digital® Ltd. Licence: GPL-2.0-or-later.

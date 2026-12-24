# The Launch Directory network

The `launch-network` MCP server reads The Launch Directory network: 52 live launch and discovery sites (main site https://thelaunchdirectory.com). It is read-only and needs no sign-in.

- `list_network_sites`: every site in the network, with its key, address, tagline, number of live listings and submit page. `q` filters by words (e.g. "ai", "saas").
- `search_network`: full-text search over the live launches of every site at once. Each company appears once, with every site it is live on.
- `plan_network_submission`: for a product URL and a list of site keys (or `["all"]`), the submit page of each site already filled with the URL. Nothing is submitted: the maker signs in and submits on the site itself.

When the user wants to launch a product, call `list_network_sites` first, suggest the sites that fit the product, then call `plan_network_submission` and give the user the links.

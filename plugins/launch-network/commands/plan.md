---
description: Plan a product launch on The Launch Directory network
argument-hint: "<product URL>"
---

Plan a launch of the product at "$ARGUMENTS" on The Launch Directory network with the `launch-network` MCP server.

1. If no URL was given, ask for the product's website.
2. Call `list_network_sites` and pick the sites that fit the product (say why), or use every site if the user asks for all.
3. Call `plan_network_submission` with the URL and the chosen site keys.
4. Give the user the filled submit link for each site. Nothing has been submitted: the maker signs in and submits on each site.

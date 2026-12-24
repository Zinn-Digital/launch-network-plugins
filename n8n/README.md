# n8n nodes for The Launch Directory network

Community nodes for [n8n](https://n8n.io) that work with [The Launch Directory](https://thelaunchdirectory.com)
network: 52 launch and discovery sites for new products.

## Install

In n8n: **Settings > Community Nodes > Install**, then enter `@zinn-digital/n8n-nodes-launch-directory`.

## Nodes

**Launch Directory Network** (action, also usable as an AI agent tool)

| Resource | Operation | What it does | Key needed |
|---|---|---|---|
| Launch | Search the Network | Full-text search over the live launches of every site at once (or newest / most voted) | No |
| Launch | Get a Site's Feed | One site's launches: today, this week, trending, most voted, recent, upcoming and more | No |
| Network Site | List | Every site with its key, address, live listings and submit page | No |
| Network Site | Plan a Launch | Pre-filled submit pages for your product on one or many sites. Nothing is submitted or charged | No |
| Submission (Draft) | Create From URL | Starts a listing from your website; an AI drafts the profile from the site in about a minute | Yes |
| Submission (Draft) | Get | Reads a draft and its status (`crawling`, then `ready`) | Yes |
| Submission (Draft) | Submit | Saves a ready draft as your listing (not published yet; nothing is charged) | Yes |

**Launch Directory Network Trigger** (polling): starts a workflow when a new launch goes live on one site, or on
any network site (optionally only launches matching search words). The first poll after activation only
remembers what is already there, so you get new launches only.

## Credentials

Only the Submission operations need a key. Create **Launch Directory API** credentials with:

- **Site**: the network site the key belongs to, e.g. `thelaunchdirectory.com` (each site has its own API and keys).
- **API Key**: a personal key from that site's **Account > Developers** page (`/account/developers`).

The key is only ever sent to the site named in the credential.

Publishing a submitted listing (free or paid) is done on the site itself; these nodes never pay for anything.

## Links

- API reference: https://thelaunchdirectory.com/developers
- Source: https://github.com/Zinn-Digital/launch-network-plugins/tree/main/n8n

Made by [Zinn Digital](https://zinndigital.com). MIT licence.

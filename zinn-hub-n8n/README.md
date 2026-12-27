# Zinn Hub nodes for n8n

An n8n community node for [Zinn Hub](https://zinnhub.com), the marketplace for freelance and technology services.

## Install

In n8n, open **Settings > Community Nodes > Install** and enter `@zinn-digital/n8n-nodes-zinn-hub`.

## Credentials

1. Open your Zinn Hub account and go to [API keys](https://zinnhub.com/account/api-keys/).
2. Create a key and tick only the permissions your workflow needs.
3. In n8n, create a **Zinn Hub API** credential and paste the key.

## Zinn Hub Trigger

Starts a workflow when an order is created, delivered, sent back for a revision, completed or cancelled, when you receive a
message, or when a job fits one of your job alerts. Each call from Zinn Hub is signed. The node checks the signature and
the time of the call, and refuses anything else.

If your n8n answers late, Zinn Hub sends the same event again with the same `id`. Where a second run would do harm, add
n8n's **Remove Duplicates** node after the trigger and compare the field `id`.

## Zinn Hub

- **Order**: get one, get many
- **Listing**: get one, get many, create a draft
- **Conversation**: get one, get many, reply
- **Job**: get many

The node cannot buy, pay, refund, accept a delivery or publish a listing.

## Example

Send new orders to a team chat: add **Zinn Hub Trigger** with the event *Order Created* and the role *Seller*, connect your
chat node, and use `{{ $json.data.title }}` and `{{ $json.data.url }}` in the message.

## Help

- [Zinn Hub API guide](https://zinnhub.com/integrations/api/)
- [About API keys](https://zinnhub.com/help/personal-api-keys/)
- [Contact](https://zinnhub.com/contact-us/)
- [n8n community nodes](https://docs.n8n.io/integrations/community-nodes/)

## License

MIT

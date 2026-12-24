'use strict';

const { networkCall, withDomainId } = require('../lib');

const perform = async (z, bundle) => {
  const q = String(bundle.inputData.q || '').trim().slice(0, 200);
  const content = await networkCall(z, 'search_network', { q, sort: 'newest', limit: 50 });
  return withDomainId(content.items);
};

module.exports = {
  key: 'new_network_launch',
  noun: 'Launch',
  display: {
    label: 'New Launch on the Network',
    description: 'Triggers when a new product goes live on any of the 52 sites in The Launch Directory network.',
  },
  operation: {
    inputFields: [
      {
        key: 'q',
        label: 'Only Launches Matching',
        required: false,
        helpText: 'Optional words such as `ai`, `saas` or `crm`. Leave blank for every new launch.',
      },
    ],
    perform,
    sample: {
      id: 'example.com',
      domain: 'example.com',
      name: 'Example App',
      tagline: 'The simplest way to plan a product launch',
      website: 'https://example.com',
      found_on: [{ site: 'thelaunchdirectory.com', url: 'https://thelaunchdirectory.com/launch/example-app' }],
    },
    outputFields: [
      { key: 'id', label: 'Domain (ID)' },
      { key: 'name', label: 'Name' },
      { key: 'tagline', label: 'Tagline' },
      { key: 'website', label: 'Website' },
      { key: 'domain', label: 'Domain' },
    ],
  },
};

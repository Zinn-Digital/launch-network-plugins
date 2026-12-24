'use strict';

const { networkCall, withDomainId } = require('../lib');

const perform = async (z, bundle) => {
  const q = String(bundle.inputData.q || '').trim().slice(0, 200);
  const content = await networkCall(z, 'search_network', { q, sort: 'relevance', limit: 10 });
  return withDomainId(content.items);
};

module.exports = {
  key: 'find_launch',
  noun: 'Launch',
  display: {
    label: 'Find Launch',
    description: 'Finds a product launched on any site in The Launch Directory network (typo tolerant).',
  },
  operation: {
    inputFields: [{ key: 'q', label: 'Search Words', required: true, helpText: 'A product name or words, e.g. `notion`.' }],
    perform,
    sample: {
      id: 'example.com',
      domain: 'example.com',
      name: 'Example App',
      tagline: 'The simplest way to plan a product launch',
      website: 'https://example.com',
    },
    outputFields: [
      { key: 'id', label: 'Domain (ID)' },
      { key: 'name', label: 'Name' },
      { key: 'tagline', label: 'Tagline' },
      { key: 'website', label: 'Website' },
    ],
  },
};

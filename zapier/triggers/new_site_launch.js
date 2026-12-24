'use strict';

const { cleanSite } = require('../lib');

const perform = async (z, bundle) => {
  const site = cleanSite(bundle.inputData.site || bundle.authData.site);
  if (!site) throw new z.errors.Error('Site must be a domain, e.g. thelaunchdirectory.com', 'InvalidSite', 400);
  const response = await z.request({
    url: `https://${site}/api/v1/launches`,
    params: { section: 'recent', per_page: 50 },
  });
  return (response.data.items || []).filter((r) => r && r.id !== undefined && r.id !== null);
};

module.exports = {
  key: 'new_site_launch',
  noun: 'Launch',
  display: {
    label: 'New Launch on a Site',
    description: 'Triggers when a new product goes live on one network site (by default, the site you connected).',
  },
  operation: {
    inputFields: [
      {
        key: 'site',
        label: 'Site',
        required: false,
        helpText: 'A network site domain such as `thelaunchdirectory.com`. Leave blank to use the connected site.',
      },
    ],
    perform,
    sample: {
      id: 132929,
      slug: 'example-app',
      name: 'Example App',
      tagline: 'The simplest way to plan a product launch',
      website: 'https://example.com',
      domain: 'example.com',
      url: 'https://thelaunchdirectory.com/launch/example-app',
      category: { slug: 'productivity', name: 'Productivity' },
      pricing_model: 'freemium',
      votes: 12,
      went_live_at: '2026-12-24T09:00:00Z',
    },
    outputFields: [
      { key: 'id', label: 'ID', type: 'integer' },
      { key: 'name', label: 'Name' },
      { key: 'tagline', label: 'Tagline' },
      { key: 'website', label: 'Website' },
      { key: 'url', label: 'Listing URL' },
      { key: 'category__name', label: 'Category' },
      { key: 'category__slug', label: 'Category Slug' },
      { key: 'votes', label: 'Votes', type: 'integer' },
      { key: 'went_live_at', label: 'Went Live At', type: 'datetime' },
    ],
  },
};

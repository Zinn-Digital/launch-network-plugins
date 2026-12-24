'use strict';

const { accountSite } = require('../lib');

const perform = async (z, bundle) => {
  const site = accountSite(z, bundle);
  const response = await z.request({
    url: `https://${site}/api/v1/drafts`,
    method: 'POST',
    body: { url: String(bundle.inputData.url || '').trim() },
  });
  return response.data;
};

module.exports = {
  key: 'create_draft',
  noun: 'Draft',
  display: {
    label: 'Create Submission Draft',
    description:
      'Starts a listing draft from a product website on the connected site. The AI drafts the profile in about a minute; nothing is published or charged.',
  },
  operation: {
    inputFields: [
      {
        key: 'url',
        label: 'Product Website',
        required: true,
        helpText: "The product's public website, e.g. `https://example.com`.",
      },
    ],
    perform,
    sample: {
      id: 'd7f3c2a1-0000-4000-8000-000000000000',
      url_submitted: 'https://example.com',
      domain: 'example.com',
      status: 'crawling',
      edit_url: 'https://thelaunchdirectory.com/submit/d/d7f3c2a1-0000-4000-8000-000000000000',
      created_at: '2026-12-24T09:00:00Z',
    },
    outputFields: [
      { key: 'id', label: 'Draft ID' },
      { key: 'status', label: 'Status' },
      { key: 'domain', label: 'Domain' },
      { key: 'edit_url', label: 'Edit URL' },
    ],
  },
};

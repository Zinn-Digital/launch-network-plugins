'use strict';

const { accountSite, draftId } = require('../lib');

const perform = async (z, bundle) => {
  const site = accountSite(z, bundle);
  const id = draftId(z, bundle.inputData.draft_id);
  const response = await z.request({ url: `https://${site}/api/v1/drafts/${id}/submit`, method: 'POST' });
  return response.data;
};

module.exports = {
  key: 'submit_draft',
  noun: 'Draft',
  display: {
    label: 'Submit Draft',
    description:
      'Turns a ready draft into your listing on the connected site (free listing; paid options are chosen on the site).',
  },
  operation: {
    inputFields: [
      {
        key: 'draft_id',
        label: 'Draft ID',
        required: true,
        helpText: 'The ID returned by **Create Submission Draft**. The draft must have status `ready`.',
      },
    ],
    perform,
    sample: {
      id: 'd7f3c2a1-0000-4000-8000-000000000000',
      status: 'submitted',
      domain: 'example.com',
      listing_id: 132929,
      submitted_at: '2026-12-24T09:05:00Z',
    },
    outputFields: [
      { key: 'id', label: 'Draft ID' },
      { key: 'status', label: 'Status' },
      { key: 'listing_id', label: 'Listing ID', type: 'integer' },
    ],
  },
};

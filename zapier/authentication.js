'use strict';

const { accountSite } = require('./lib');

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'site',
      label: 'Site',
      required: true,
      default: 'thelaunchdirectory.com',
      helpText:
        'The network site your key belongs to (its domain), e.g. `thelaunchdirectory.com`. Every site in The Launch Directory network has its own API and its own keys.',
    },
    {
      key: 'api_key',
      label: 'API Key',
      required: true,
      type: 'password',
      helpText:
        "Create a personal API key on the site's [Account > Developers](https://thelaunchdirectory.com/account/developers) page (use the same site as above).",
    },
  ],
  test: async (z, bundle) => {
    const site = accountSite(z, bundle);
    const response = await z.request({ url: `https://${site}/api/v1/me` });
    return response.data;
  },
  connectionLabel: '{{bundle.inputData.email}} on {{bundle.authData.site}}',
};

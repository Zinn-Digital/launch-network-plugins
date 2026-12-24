'use strict';

const { version } = require('./package.json');
const { version: platformVersion } = require('zapier-platform-core');
const authentication = require('./authentication');
const { addKey, checkResponse } = require('./lib');
const newNetworkLaunch = require('./triggers/new_network_launch');
const newSiteLaunch = require('./triggers/new_site_launch');
const createDraft = require('./creates/create_draft');
const submitDraft = require('./creates/submit_draft');
const findLaunch = require('./searches/find_launches');

module.exports = {
  version,
  platformVersion,
  authentication,
  beforeRequest: [addKey],
  afterResponse: [checkResponse],
  triggers: { [newNetworkLaunch.key]: newNetworkLaunch, [newSiteLaunch.key]: newSiteLaunch },
  creates: { [createDraft.key]: createDraft, [submitDraft.key]: submitDraft },
  searches: { [findLaunch.key]: findLaunch },
};

'use strict';

const DEFAULT_BASE_URL = 'https://app.bouncezero.io/api/v1';

const BounceZeroApi = {
  name: 'bounceZeroApi',
  displayName: 'BounceZero API',
  documentationUrl: 'https://bouncezero.io/n8n-email-verification',
  properties: [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: { password: true },
      default: '',
      required: true,
      placeholder: 'bz_live_...',
      hint: 'Create or reveal your API key at app.bouncezero.io/integration (100 free monthly credits included)',
    },
    {
      displayName: 'API Base URL',
      name: 'baseUrl',
      type: 'string',
      default: DEFAULT_BASE_URL,
      required: false,
      placeholder: DEFAULT_BASE_URL,
      description: 'Optional custom gateway or proxy base URL. Leave as default for standard BounceZero cloud.',
    },
  ],
  authenticate: {
    type: 'generic',
    properties: {
      headers: {
        'X-API-Key': '={{$credentials.apiKey}}',
      },
    },
  },
  test: {
    request: {
      baseURL: '={{$credentials.baseUrl || "https://app.bouncezero.io/api/v1"}}',
      url: '/account/balance',
    },
  },
};

module.exports = { BounceZeroApi, DEFAULT_BASE_URL };

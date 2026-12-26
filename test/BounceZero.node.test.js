'use strict';

const fs = require('fs');
const path = require('path');
const { BounceZero, BASE_URL, resolveBaseUrl, parseEmailList } = require('../nodes/BounceZero.node');
const { BounceZeroApi } = require('../credentials/BounceZeroApi.credentials');

describe('BounceZero node description', () => {
  const { description } = BounceZero;

  test('has correct displayName and camelCase name', () => {
    expect(description.displayName).toBe('BounceZero');
    expect(description.name).toBe('bounceZero');
  });

  test('is usable as an n8n AI Agent Tool', () => {
    expect(description.usableAsTool).toBe(true);
  });

  test('declares valid SVG icon file on disk', () => {
    expect(description.icon).toBe('file:bouncezero.svg');
    const svgPath = path.join(__dirname, '../nodes/bouncezero.svg');
    expect(fs.existsSync(svgPath)).toBe(true);
  });

  test('has one input and one output', () => {
    expect(description.inputs).toEqual(['main']);
    expect(description.outputs).toEqual(['main']);
  });

  test('requires bounceZeroApi credentials', () => {
    const cred = description.credentials.find(c => c.name === 'bounceZeroApi');
    expect(cred).toBeDefined();
    expect(cred.required).toBe(true);
  });

  test('has all 6 operations with verifyEmail default', () => {
    const opProp = description.properties.find(p => p.name === 'operation');
    expect(opProp).toBeDefined();
    const opValues = opProp.options.map(o => o.value);
    expect(opValues).toEqual([
      'verifyEmail',
      'verifyBatch',
      'checkDomain',
      'analyzeList',
      'submitBulk',
      'getBulkStatus',
    ]);
    expect(opProp.default).toBe('verifyEmail');
  });

  test('has email property for verifyEmail', () => {
    const emailProp = description.properties.find(p => p.name === 'email');
    expect(emailProp).toBeDefined();
    expect(emailProp.required).toBe(true);
    expect(emailProp.displayOptions.show.operation).toContain('verifyEmail');
  });

  test('has domain property for checkDomain', () => {
    const domProp = description.properties.find(p => p.name === 'domain');
    expect(domProp).toBeDefined();
    expect(domProp.displayOptions.show.operation).toContain('checkDomain');
  });

  test('shares emails property across verifyBatch, analyzeList, and submitBulk', () => {
    const emailsProp = description.properties.find(p => p.name === 'emails');
    expect(emailsProp).toBeDefined();
    expect(emailsProp.displayOptions.show.operation).toEqual(['verifyBatch', 'analyzeList', 'submitBulk']);
  });

  test('has waitForResults and splitResults booleans', () => {
    const waitProp = description.properties.find(p => p.name === 'waitForResults');
    const splitProp = description.properties.find(p => p.name === 'splitResults');
    expect(waitProp.default).toBe(true);
    expect(splitProp.default).toBe(true);
    expect(splitProp.displayOptions.show.operation).toEqual(['verifyBatch', 'submitBulk']);
  });

  test('has execute method', () => {
    expect(typeof BounceZero.execute).toBe('function');
  });
});

describe('BounceZero API URL resolution and endpoints', () => {
  const src = fs.readFileSync(path.join(__dirname, '../nodes/BounceZero.node.js'), 'utf8');

  test('default BASE_URL is https://app.bouncezero.io/api/v1', () => {
    expect(BASE_URL).toBe('https://app.bouncezero.io/api/v1');
  });

  test('resolveBaseUrl defaults cleanly and strips trailing slashes', () => {
    expect(resolveBaseUrl({})).toBe('https://app.bouncezero.io/api/v1');
    expect(resolveBaseUrl({ baseUrl: '  ' })).toBe('https://app.bouncezero.io/api/v1');
    expect(resolveBaseUrl({ baseUrl: 'https://proxy.internal/api/v1///' })).toBe('https://proxy.internal/api/v1');
  });

  test('uses canonical /verify, /verify/batch, /domain, /analyze/list, and /verify/bulk paths', () => {
    expect(src).toContain('`${baseUrl}/verify`');
    expect(src).toContain('`${baseUrl}/verify/batch`');
    expect(src).toContain('`${baseUrl}/domain/');
    expect(src).toContain('`${baseUrl}/analyze/list`');
    expect(src).toContain('`${baseUrl}/verify/bulk`');
    expect(src).toContain('/verify/bulk/${jobId}/status');
    expect(src).not.toContain('/api/v1/bulk');
  });
});

describe('BounceZeroApi credentials', () => {
  test('has apiKey password field and optional baseUrl field', () => {
    expect(BounceZeroApi.name).toBe('bounceZeroApi');
    const keyField = BounceZeroApi.properties.find(p => p.name === 'apiKey');
    const urlField = BounceZeroApi.properties.find(p => p.name === 'baseUrl');
    expect(keyField.typeOptions.password).toBe(true);
    expect(keyField.required).toBe(true);
    expect(urlField.default).toBe('https://app.bouncezero.io/api/v1');
    expect(BounceZeroApi.authenticate.properties.headers['X-API-Key']).toBeTruthy();
  });
});

describe('n8n package.json', () => {
  const pkg = require('../package.json');

  test('matches n8n community node specification', () => {
    expect(pkg.name).toBe('n8n-nodes-bouncezero');
    expect(pkg.version).toBe('1.1.0');
    expect(pkg.keywords).toContain('n8n-community-node-package');
    expect(pkg.n8n.credentials).toContain('credentials/BounceZeroApi.credentials.js');
    expect(pkg.n8n.nodes).toContain('nodes/BounceZero.node.js');
  });
});

describe('parseEmailList and execute behavior', () => {
  test('parses newline, comma, and semicolon lists while filtering non emails', () => {
    expect(parseEmailList(' a@b.com \nc@d.com, bad ; e@f.io ')).toEqual(['a@b.com', 'c@d.com', 'e@f.io']);
  });

  test('executes verifyEmail and computes convenience flags', async () => {
    const httpMock = jest.fn().mockResolvedValue({
      email: 'ceo@acme.com',
      classification: 'valid',
      score: 96,
      metadata: { internal_classification: 'verified' },
    });
    const ctx = {
      getCredentials: async () => ({ apiKey: 'bz_live_test123' }),
      getInputData: () => [{ json: {} }],
      getNodeParameter: (name) => (name === 'operation' ? 'verifyEmail' : 'ceo@acme.com'),
      helpers: { httpRequest: httpMock },
    };
    const [out] = await BounceZero.execute(ctx);
    expect(out).toHaveLength(1);
    expect(out[0].json.is_safe).toBe(true);
    expect(out[0].json.is_catch_all).toBe(false);
    expect(out[0].json.is_risky).toBe(false);
    expect(httpMock).toHaveBeenCalledWith(expect.objectContaining({
      method: 'POST',
      url: 'https://app.bouncezero.io/api/v1/verify',
    }));
  });

  test('executes verifyBatch and splits items', async () => {
    const httpMock = jest.fn().mockResolvedValue({
      results: [
        { email: 'ok@a.com', score: 92, metadata: { internal_classification: 'verified' } },
        { email: 'ca@b.com', score: 62, metadata: { internal_classification: 'catch_all' } },
      ],
    });
    const params = { operation: 'verifyBatch', emails: 'ok@a.com,ca@b.com', splitResults: true };
    const ctx = {
      getCredentials: async () => ({ apiKey: 'bz_live_test123' }),
      getInputData: () => [{ json: {} }],
      getNodeParameter: (name) => params[name],
      helpers: { httpRequest: httpMock },
    };
    const [out] = await BounceZero.execute(ctx);
    expect(out).toHaveLength(2);
    expect(out[0].json.is_safe).toBe(true);
    expect(out[1].json.is_catch_all).toBe(true);
  });
});

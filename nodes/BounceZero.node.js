'use strict';

const BASE_URL = 'https://app.bouncezero.io/api/v1';

function resolveBaseUrl(credentials) {
  const raw = credentials && credentials.baseUrl ? String(credentials.baseUrl).trim() : '';
  return (raw || BASE_URL).replace(/\/+$/, '');
}

function parseEmailList(raw) {
  return String(raw || '')
    .split(/[\n,;]+/)
    .map(e => e.trim())
    .filter(e => e.includes('@'));
}

const BounceZero = {
  description: {
    displayName: 'BounceZero',
    name: 'bounceZero',
    icon: 'file:bouncezero.svg',
    group: ['transform'],
    version: 1,
    usableAsTool: true,
    subtitle: '={{$parameter["operation"]}}',
    description: 'Verify emails, batch lists, and MX Secure Email Gateways with BounceZero ($0 charged on Unknowns)',
    defaults: { name: 'BounceZero' },
    inputs: ['main'],
    outputs: ['main'],
    credentials: [
      {
        name: 'bounceZeroApi',
        required: true,
      },
    ],
    properties: [
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        options: [
          {
            name: 'Verify Email',
            value: 'verifyEmail',
            description: 'Verify a single email address and return 65+ SMTP, MX, catch all, and gateway signals ($0 on Unknown)',
            action: 'Verify an email address',
          },
          {
            name: 'Verify Batch (Up to 100)',
            value: 'verifyBatch',
            description: 'Synchronously verify up to 100 emails in a single HTTP request with instant breakdown',
            action: 'Verify up to 100 emails synchronously',
          },
          {
            name: 'Check Domain & MX Gateway',
            value: 'checkDomain',
            description: 'Inspect MX records, Mimecast/Proofpoint/M365/GWS provider, SPF, DMARC, catch all, and disposable status',
            action: 'Check a domain and MX gateway',
          },
          {
            name: 'Analyze List Hygiene',
            value: 'analyzeList',
            description: 'Pre scan an email list for syntax errors, domain distribution, and role accounts without SMTP probing',
            action: 'Analyze list composition',
          },
          {
            name: 'Submit Bulk Job (Up to 10,000)',
            value: 'submitBulk',
            description: 'Submit up to 10,000 emails for asynchronous bulk verification',
            action: 'Submit a bulk verification job',
          },
          {
            name: 'Get Bulk Job Status',
            value: 'getBulkStatus',
            description: 'Check completion progress and summary counts of a bulk job',
            action: 'Get bulk job status',
          },
        ],
        default: 'verifyEmail',
      },

      {
        displayName: 'Email',
        name: 'email',
        type: 'string',
        placeholder: 'user@company.com',
        required: true,
        displayOptions: { show: { operation: ['verifyEmail'] } },
        default: '',
        description: 'The email address to verify',
      },

      {
        displayName: 'Domain',
        name: 'domain',
        type: 'string',
        placeholder: 'company.com',
        required: true,
        displayOptions: { show: { operation: ['checkDomain'] } },
        default: '',
        description: 'Domain name or email address to inspect (@ prefix or local part is stripped automatically)',
      },

      {
        displayName: 'Emails',
        name: 'emails',
        type: 'string',
        typeOptions: { rows: 8 },
        placeholder: 'lead1@company.com\nlead2@company.com',
        required: true,
        displayOptions: { show: { operation: ['verifyBatch', 'analyzeList', 'submitBulk'] } },
        default: '',
        description: 'Newline, comma, or semicolon separated email addresses (up to 100 for Verify Batch, up to 10,000 for Submit Bulk)',
      },
      {
        displayName: 'Wait for Completion',
        name: 'waitForResults',
        type: 'boolean',
        default: true,
        displayOptions: { show: { operation: ['submitBulk'] } },
        description: 'Whether to poll until the bulk job finishes and return verified rows. Disable to return job_id immediately.',
      },
      {
        displayName: 'Poll Interval (Seconds)',
        name: 'pollInterval',
        type: 'number',
        default: 10,
        typeOptions: { minValue: 5, maxValue: 60 },
        displayOptions: { show: { operation: ['submitBulk'], waitForResults: [true] } },
        description: 'Seconds between status checks while waiting',
      },
      {
        displayName: 'Output One Item Per Email',
        name: 'splitResults',
        type: 'boolean',
        default: true,
        displayOptions: {
          show: {
            operation: ['verifyBatch', 'submitBulk'],
          },
        },
        description: 'Whether to emit one n8n item per verified email for downstream IF/Switch routing',
      },

      {
        displayName: 'Job ID',
        name: 'jobId',
        type: 'string',
        required: true,
        displayOptions: { show: { operation: ['getBulkStatus'] } },
        default: '',
        description: 'The bulk job ID returned by Submit Bulk Job',
      },
    ],
  },

  async execute(context) {
    const credentials = await context.getCredentials('bounceZeroApi');
    const apiKey      = credentials.apiKey;
    const baseUrl     = resolveBaseUrl(credentials);
    const items       = context.getInputData();
    const operation   = context.getNodeParameter('operation', 0);

    const headers = {
      'X-API-Key':    apiKey,
      'Content-Type': 'application/json',
      'User-Agent':   'BounceZero-n8n/1.1.1',
    };

    const returnData = [];

    for (let i = 0; i < items.length; i++) {
      if (operation === 'verifyEmail') {
        const email = context.getNodeParameter('email', i);
        const resp  = await context.helpers.httpRequest({
          method:  'POST',
          url:     `${baseUrl}/verify`,
          headers,
          body:    JSON.stringify({ email }),
          json:    true,
        });
        const internalCls = (resp.metadata && resp.metadata.internal_classification) || resp.classification;
        resp.internal_classification = internalCls;
        resp.is_safe      = resp.score >= 70 && internalCls !== 'invalid' && internalCls !== 'disposable';
        resp.is_catch_all = internalCls === 'catch_all';
        resp.is_risky     = resp.score < 50 || internalCls === 'invalid' || internalCls === 'disposable';
        returnData.push({ json: resp });

      } else if (operation === 'verifyBatch') {
        const emailsRaw    = context.getNodeParameter('emails', i);
        const splitResults = context.getNodeParameter('splitResults', i, true);
        const emails       = parseEmailList(emailsRaw).slice(0, 100);
        const resp         = await context.helpers.httpRequest({
          method:  'POST',
          url:     `${baseUrl}/verify/batch`,
          headers,
          body:    JSON.stringify({ emails }),
          json:    true,
        });
        if (splitResults && Array.isArray(resp.results)) {
          for (const r of resp.results) {
            const internalCls = (r.metadata && r.metadata.internal_classification) || r.classification;
            r.internal_classification = internalCls;
            r.is_safe      = r.score >= 70 && internalCls !== 'invalid' && internalCls !== 'disposable';
            r.is_catch_all = internalCls === 'catch_all';
            r.is_risky     = r.score < 50 || internalCls === 'invalid' || internalCls === 'disposable';
            returnData.push({ json: r });
          }
        } else {
          returnData.push({ json: resp });
        }

      } else if (operation === 'checkDomain') {
        let domain = context.getNodeParameter('domain', i);
        domain = String(domain || '').replace(/^@/, '').replace(/^[^@]+@/, '').toLowerCase().trim();
        let resp;
        try {
          resp = await context.helpers.httpRequest({
            method:  'GET',
            url:     `${baseUrl}/domain/${encodeURIComponent(domain)}`,
            headers,
            json:    true,
          });
        } catch (err) {
          if (err.response && err.response.status === 404) {
            resp = { domain, mx_found: false, provider: null };
          } else {
            throw err;
          }
        }
        resp.domain   = domain;
        resp.is_safe  = Boolean(resp.mx_found && !resp.is_disposable_domain && resp.risk_level !== 'high');
        resp.is_risky = Boolean(!resp.mx_found || resp.is_disposable_domain || resp.risk_level === 'high');
        returnData.push({ json: resp });

      } else if (operation === 'analyzeList') {
        const emailsRaw = context.getNodeParameter('emails', i);
        const emails    = parseEmailList(emailsRaw);
        const resp      = await context.helpers.httpRequest({
          method:  'POST',
          url:     `${baseUrl}/analyze/list`,
          headers,
          body:    JSON.stringify({ emails }),
          json:    true,
        });
        returnData.push({ json: resp });

      } else if (operation === 'submitBulk') {
        const emailsRaw      = context.getNodeParameter('emails', i);
        const waitForResults = context.getNodeParameter('waitForResults', i);
        const pollInterval   = context.getNodeParameter('pollInterval', i, 10);
        const splitResults   = context.getNodeParameter('splitResults', i, true);
        const emails         = parseEmailList(emailsRaw);

        const submitResp = await context.helpers.httpRequest({
          method:  'POST',
          url:     `${baseUrl}/verify/bulk`,
          headers,
          body:    JSON.stringify({ emails }),
          json:    true,
        });
        const jobId = submitResp.job_id;

        if (!waitForResults) {
          returnData.push({ json: { job_id: jobId, status: 'submitted', email_count: emails.length } });
          continue;
        }

        const maxSeconds = 1800;
        let   waited     = 0;
        let   result     = null;

        while (waited < maxSeconds) {
          await new Promise(r => setTimeout(r, pollInterval * 1000));
          waited += pollInterval;

          const statusResp = await context.helpers.httpRequest({
            method:  'GET',
            url:     `${baseUrl}/verify/bulk/${jobId}/status`,
            headers,
            json:    true,
          });

          if (statusResp.status === 'completed') {
            result = statusResp;
            break;
          }
          if (statusResp.status === 'failed') {
            throw new Error(`BounceZero bulk job ${jobId} failed.`);
          }
        }

        if (!result) {
          throw new Error(`BounceZero bulk job ${jobId} did not complete within ${maxSeconds}s.`);
        }

        let rows = result.results;
        if (!Array.isArray(rows)) {
          const pageResp = await context.helpers.httpRequest({
            method:  'GET',
            url:     `${baseUrl}/verify/bulk/${jobId}/results?limit=1000&offset=0`,
            headers,
            json:    true,
          });
          rows = (pageResp && pageResp.results) || [];
        }

        if (splitResults) {
          for (const r of rows) {
            const internalCls = (r.metadata && r.metadata.internal_classification) || r.classification;
            r.job_id  = jobId;
            r.internal_classification = internalCls;
            r.is_safe  = r.score >= 70 && internalCls !== 'invalid' && internalCls !== 'disposable';
            r.is_risky = r.score < 50 || internalCls === 'invalid' || internalCls === 'disposable';
            returnData.push({ json: r });
          }
        } else {
          result.results = rows;
          returnData.push({ json: result });
        }

      } else if (operation === 'getBulkStatus') {
        const jobId = context.getNodeParameter('jobId', i);
        const resp  = await context.helpers.httpRequest({
          method:  'GET',
          url:     `${baseUrl}/verify/bulk/${jobId}/status`,
          headers,
          json:    true,
        });
        returnData.push({ json: resp });
      }
    }

    return [returnData];
  },
};

module.exports = { BounceZero, BASE_URL, resolveBaseUrl, parseEmailList };

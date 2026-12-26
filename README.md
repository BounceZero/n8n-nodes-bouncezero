# n8n Community Node for BounceZero (`n8n-nodes-bouncezero`)

Official **BounceZero** (`BOUNCEZERO LTD`, UK Co. No. `17153835`) node for **n8n** workflows and **n8n AI Agents** (`usableAsTool: true`). Verify single emails, synchronous 100 email batches, domain MX Secure Email Gateways (`Mimecast`, `Proofpoint`, `Microsoft 365`, `Google Workspace`, `Yahoo`), and 10,000 email bulk lists with `$0` charged on `unknown` verdicts.

## Installation

### Option A: Self Hosted n8n Custom / Docker Install (Immediate)

```bash
cd ~/.n8n/nodes
npm install github:BounceZero/n8n-nodes-bouncezero
```

### Option B: n8n Community Nodes UI

1. Open your n8n instance and go to **Settings > Community Nodes**.
2. Install `n8n-nodes-bouncezero`.
3. Create a **BounceZero API** credential using your `bz_live_...` API key from `https://app.bouncezero.io/integration` (`100` free monthly credits included).

## Operations Included (`usableAsTool: true`)

1. **Verify Email (`POST /verify`):** Real time 5 stage verification returning `65+` JSON fields (`classification`, `internal_classification`, `score`, `is_safe`, `is_catch_all`, `is_risky`, `refunded`).
2. **Verify Batch (`POST /verify/batch`):** Synchronously verify up to `100` emails in a single HTTP request and emit one n8n item per address.
3. **Check Domain & MX Gateway (`GET /domain/{domain}`):** Inspect MX records, provider (`google_workspace`, `microsoft_365`, `mimecast`, `proofpoint`, `yahoo`), SPF, DMARC, catch all, and disposable domain status.
4. **Analyze List Hygiene (`POST /analyze/list`):** Fast pre flight syntax, role account, and provider distribution check.
5. **Submit Bulk Job (`POST /verify/bulk`):** Queue up to `10,000` emails asynchronously with optional polling and item splitting.
6. **Get Bulk Job Status (`GET /verify/bulk/{job_id}/status`):** Retrieve completion progress for large asynchronous jobs.

## Documentation & Support

* Setup Guide: `https://bouncezero.io/n8n-email-verification`
* API Reference: `https://docs.bouncezero.io`
* Support: `support@bouncezero.io`

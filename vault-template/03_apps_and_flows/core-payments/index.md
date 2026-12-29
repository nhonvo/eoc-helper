---
type: app
seed: true
app_slug: core-payments
app_code: PAY-01
name: "Sample: Core Payments Service"
tier: Tier 0
business_domain: "Checkout & Settlement"
repo_path: "~/work/core-payments-api"
depends_on: [auth-gateway, ledger-db, bank-gateway]
consumed_by: [checkout-web, mobile-bff]
snow_ci: "PROD-CORE-PAYMENTS"
pd_service: "Core Payments Prod"
env_links:
  grafana: "https://grafana.example.internal/d/pay-01"
  splunk: "https://splunk.example.internal/app/search?q=index%3Dpayments"
components:
  - id: checkout-web
    name: Checkout Web
    kind: frontend
    owner_team: l2-checkout
  - id: core-payments-api
    name: Core Payments API
    kind: service
    repo_path: "~/work/core-payments-api"
    owner_team: l2-payments
  - id: bank-gateway
    name: External Bank Gateway
    kind: external
    owner_team: vendor-bank
---

## Architecture & Business Flow

```mermaid
flowchart LR
    CW["checkout-web"] --> PAY["core-payments-api"]
    PAY --> DB[("ledger-db")]
    PAY --> BG["bank-gateway"]
```

## Key Operational Notes
- Primary error code `ERR-5042` indicates upstream `bank-gateway` timeout (`> 30s`).
- Safe to delete this sample via `/claude/devtools` (`Clear Seed / Demo Notes`).

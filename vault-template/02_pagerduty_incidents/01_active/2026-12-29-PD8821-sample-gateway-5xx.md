---
type: pagerduty_incident
seed: true
pd_incident_id: PD-8821
title: "Sample: Spike in 5xx errors on Payment Gateway"
severity: SEV2
stage: active
app: core-payments
bridge_url: "https://teams.microsoft.com/example-bridge"
linked_snow_tickets: [INC0012345]
linked_runbooks:
  - 04_runbooks_and_kedb/02_pagerduty_runbooks/payment-timeout-5042.md
triggered_at: 2026-12-29T09:10:00+07:00
acknowledged_at: 2026-12-29T09:12:00+07:00
mitigated_at: ""
resolved_at: ""
postmortem_path: ""
tags: [pagerduty, sample, sev2, payments]
---

## Incident Timeline
- `09:10` [detection] PagerDuty SEV2 triggered: 5xx rate > 5% on `core-payments`.
- `09:12` [action] Acknowledged by EOC; opened war-room bridge and linked runbook.

## Root Cause Trace
```trace
app: core-payments
flow: checkout-settlement
steps:
  - id: 1
    component: checkout-web
    action: "POST /api/v1/checkout/capture"
    status: ok
    latency_ms: 42
  - id: 2
    component: core-payments-api
    action: "PaymentService.capture() -> ledger lock"
    file: "src/services/payment.ts:184"
    status: ok
    latency_ms: 118
  - id: 3
    component: bank-gateway
    action: "HTTP POST /settle -> 504 Gateway Timeout"
    file: "src/clients/bank-gateway.ts:92"
    status: error
    latency_ms: 30012
```

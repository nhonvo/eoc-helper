---
type: runbook
seed: true
title: "Sample: Payment Gateway Timeout (ERR-5042) Runbook"
description: "Step-by-step triage SOP for ERR-5042 timeouts."
app: core-payments
severity: SEV2
owner_team: l2-payments
tags: [runbook, sample, payments, timeout]
---

## Quick Triage Checklist
- [ ] Confirm `ERR-5042` spike in Splunk (`index=payments ERR-5042`).
- [ ] Verify `bank-gateway` status page and latency p99 in Grafana.
- [ ] Check stuck locks in `ledger-db` using the SQL tab below.
- [ ] Escalate to `l2-payments` if p99 stays `> 10s` for `> 5m`.

## Diagnostic Queries

```sql title="SQL"
SELECT id, status, updated_at
FROM settlements
WHERE status = 'PENDING_CAPTURE'
  AND updated_at < NOW() - INTERVAL '5 minutes'
LIMIT 50;
```

```bash title="Splunk"
index=payments sourcetype=app_json error_code="ERR-5042"
| stats count by region, gateway_host
```

## On-Call Flashcard Drills
What does ERR-5042 mean in Core Payments? :: Upstream bank-gateway HTTP 504 timeout (> 30s) during checkout capture.
Who is the L2 escalation team for Core Payments? :: l2-payments (check 05_teams_and_contacts/l2-payments.md).

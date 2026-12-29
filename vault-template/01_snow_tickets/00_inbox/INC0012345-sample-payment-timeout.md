---
type: snow_ticket
seed: true
snow_number: INC0012345
ticket_type: INC
title: "Sample: Payment capture timeout on EU checkout"
priority: P2
complexity: complex
stage: inbox
app: ""
waiting_on: ""
sla_target_at: 2026-12-30T16:00:00+07:00
linked_runbooks: []
escalation_contacts: []
created_at: 2026-12-29T09:00:00+07:00
enriched_at: ""
resolved_at: ""
tags: [snow, sample, payments]
---

## Raw Ticket Paste
Customer checkout capture calls returning HTTP 504 after 30s on EU region.
Error code seen in logs: `ERR-5042`.

## Root Cause Trace
*(Click "Enrich" then "Copy Claude Trace Prompt" to populate)*

## Resolution Checklist
- [ ] Verify error code `ERR-5042` in Splunk
- [ ] Check upstream gateway health
- [ ] Apply workaround and confirm recovery

## SNOW Work-Notes
*(Auto-formatted for ServiceNow copy/paste)*

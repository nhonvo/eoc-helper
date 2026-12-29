---
type: team_contacts
seed: true
team_slug: l2-payments
name: "Sample: L2 Payments Support"
support_tier: L2
apps: [core-payments]
timezone: "Asia/Ho_Chi_Minh (UTC+7)"
slack_channel: "#eoc-payments-l2"
email_group: "l2-payments@example.internal"
contacts:
  - full_name: "Alice Nguyen"
    role: "L2 Payments Lead"
    escalation_level: 1
    chat_handle: "@alice.payments"
    email: "alice@example.internal"
    phone: "+84-900-000-001"
    shift_window: "08:00-18:00 UTC+7"
  - full_name: "Bob Tran"
    role: "L3 Staff Engineer"
    escalation_level: 2
    chat_handle: "@bob.eng"
    email: "bob@example.internal"
    phone: "+84-900-000-002"
    shift_window: "On-Call 24x7"
---

## Escalation Notes
- Page Level 1 first via `#eoc-payments-l2`; escalate to Level 2 if unacknowledged after 10 minutes on SEV1/SEV2.

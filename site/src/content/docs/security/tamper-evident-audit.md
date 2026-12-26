---
title: "Tamper-evident audit"
description: "Hash chains and signed chains over audit events."
---

```yaml
audit:
  enabled: true
  integrity:
    mode: hash-chain
  retention:
    days: 2555
```

`retention.days` is the minimum number of days the events are kept (2555 days are about seven years). AWP defines the semantics of audit events; implementations may provide tamper-evident storage. A hash chain detects modification but not deletion of a whole chain; external anchoring or replication is an implementation choice. Storage, key management and retention enforcement are implementation concerns.

Normative text: [Audit configuration](/specification/v1/#102-audit-configuration), [Tamper evidence](/specification/v1/#105-tamper-evidence).

:::note[Compliance]
AWP provides machine-readable governance primitives that can help organizations implement and enforce their own compliance requirements. Compliance depends on the implementation, organizational controls and applicable regulatory requirements.
:::

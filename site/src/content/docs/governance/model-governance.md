---
title: "Model governance"
description: "Allowed providers and models, approval status and requirements."
---

```yaml
modelPolicy:
  allowedProviders:
    - openai
    - azure-openai
    - ollama
  allowedModels:
    - gpt-5
    - qwen3
  forbiddenModels:
    - unapproved-model
  requirements:
    approvalStatus: approved
    encryption: true
    region: EU
```


- Every agent model is validated against `modelPolicy` before the execution starts.
- Substituted (fallback) models must satisfy the policy as well and the substitution is audited.
- A model can carry `approval`, `evaluation` and `region` metadata; expired approvals do not satisfy a requirement.
- A platform can describe each model once as a `Model` manifest (limits, price, approval, defaults, profiles) that agents reference by name; `requirements.modelRef: true` requires such references ([Kind Model](/specification/v1/#61-kind-model)).
- Model invocations the runtime makes on its own for an execution fall under the model policy, the data policy and the budget as well.


Normative text: [Model governance](/specification/v1/#74-model-governance).

:::note[Compliance]
AWP provides machine-readable governance primitives that can help organizations implement and enforce their own compliance requirements. Compliance depends on the implementation, organizational controls and applicable regulatory requirements.
:::

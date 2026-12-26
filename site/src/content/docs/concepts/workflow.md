---
title: "Workflow steps and execution model"
description: "Steps, dependsOn, command steps and the execution model."
---

```yaml
workflow:
  - id: fix
    agent: fixer
  - id: test
    type: command
    command: npm test
    dependsOn:
      - fix
```

1. Cycles, duplicate step ids and unknown references are rejected.
2. A step is ready when all steps in `dependsOn` have succeeded; ready steps may run concurrently within `maxConcurrency`.
3. If a step fails after its retries, everything that depends on it is skipped.
4. Step statuses: `pending`, `running`, `waitingForApproval`, `waitingForInput`, `succeeded`, `failed`, `skipped`, `cancelled`.
5. Declared outputs of a step are available to dependent steps through expressions. Command steps write them as files to `$AWP_OUTPUTS`; outputs of a failed attempt are discarded ([Step outputs](/specification/v1/#564-step-outputs)).
6. An agent or command step can run once per item of a list with `forEach` ([Iteration](/specification/v1/#565-iteration)).
7. Every step may have a `when` condition; a step whose condition is false is skipped with reason `condition`, and the execution can still succeed ([Conditions](/specification/v1/#312-conditions)).
8. Besides agent and command steps there are approval and input steps, workflow steps that start another workflow as a child execution ([Workflow steps](/specification/v1/#566-workflow-steps)) and tool steps that call exactly one tool without a model ([Tool steps](/specification/v1/#567-tool-steps)).
9. An output can declare a `schema`; the runtime validates the value before a dependent step reads it ([Schemas](/specification/v1/#59-schemas)).

Normative text: [Workflow steps](/specification/v1/#56-workflow-steps), [Execution model](/specification/v1/#563-execution-model).

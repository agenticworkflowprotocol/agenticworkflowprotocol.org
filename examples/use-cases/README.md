# Use cases

Four workflows that an organisation would plausibly run, written completely against
[AWP v1](../../spec/v1/README.md) to test the specification: each directory holds the workflows,
the agents, models and policies they refer to, and one `WorkflowRun`.

These manifests are not normative, and no runtime ran them. They validate with the reference
checker under all profiles, and the digests in them are real: `npm test` verifies the digest of
every manifest and checks that every reference between the manifests of a directory carries the
version and the digest of the manifest it names (see [conformance](../../conformance/README.md)).
Signature and provenance references are placeholders. All names are neutral (`example-cloud-eu`,
`example-large`, hosts under `example.com`).

Each workflow is the closest valid `v1` manifest for its requirement. Where `v1` cannot express a
requirement, a comment that starts with `Not expressible in v1` says so at the place and names the
entry of the gap list in [runtime feedback, section 14](../../docs/runtime-feedback.md#14-from-four-example-workflows).
Four proposals came out of these workflows:
[AEP-0035](../../aep/0035-approval-integrity.md) (approval integrity),
[AEP-0036](../../aep/0036-steps-after-failure.md) (steps after a failure),
[AEP-0037](../../aep/0037-child-executions.md) (child executions) and
[AEP-0038](../../aep/0038-fan-out-and-results.md) (fan-out and results).

| Use case | What it does | Manifests |
| --- | --- | --- |
| [Incident remediation](#incident-remediation) | An alert starts a read-only diagnosis; a person approves the concrete change; tool steps apply it, verify it and revert it; a post-mortem draft is filed. | [`incident-remediation.workflow.yaml`](incident-remediation/incident-remediation.workflow.yaml), [`incident-postmortem.workflow.yaml`](incident-remediation/incident-postmortem.workflow.yaml), [`sre-diagnostician.agent.yaml`](incident-remediation/sre-diagnostician.agent.yaml), [`sre-reasoning.model.yaml`](incident-remediation/sre-reasoning.model.yaml), [`no-autonomous-production-changes.policy.yaml`](incident-remediation/no-autonomous-production-changes.policy.yaml), [`incident-remediation.run.yaml`](incident-remediation/incident-remediation.run.yaml) |
| [Staged release](#staged-release) | Build, test and scan; an agent writes release notes and a risk level; rollout to dev, staging and production with a soak time and approvals in production; rollback when metrics degrade. | [`service-release.workflow.yaml`](release-pipeline/service-release.workflow.yaml), [`service-deploy.workflow.yaml`](release-pipeline/service-deploy.workflow.yaml), [`release-manager.agent.yaml`](release-pipeline/release-manager.agent.yaml), [`example-large-eu.model.yaml`](release-pipeline/example-large-eu.model.yaml), [`deploy-dev.policy.yaml`](release-pipeline/deploy-dev.policy.yaml), [`deploy-staging.policy.yaml`](release-pipeline/deploy-staging.policy.yaml), [`deploy-production.policy.yaml`](release-pipeline/deploy-production.policy.yaml), [`service-release.run.yaml`](release-pipeline/service-release.run.yaml) |
| [Support ticket triage](#support-ticket-triage) | Classify a ticket, look up the customer, draft a reply, have risky replies reviewed, translate through a remote agent and send. Personal data stays in the EU, payment data reaches no model. | [`support-triage.workflow.yaml`](support-triage/support-triage.workflow.yaml), [`support-reply-delivery.workflow.yaml`](support-triage/support-reply-delivery.workflow.yaml), [`ticket-classifier.agent.yaml`](support-triage/ticket-classifier.agent.yaml), [`example-small-eu.model.yaml`](support-triage/example-small-eu.model.yaml), [`example-large-eu.model.yaml`](support-triage/example-large-eu.model.yaml), [`support-data-protection.policy.yaml`](support-triage/support-data-protection.policy.yaml), [`support-triage.run.yaml`](support-triage/support-triage.run.yaml) |
| [Fleet dependency updates](#fleet-dependency-updates) | A weekly parent starts one child per repository that updates dependencies, runs the tests and opens a pull request, with a cost limit per repository, and posts a report. | [`fleet-dependency-updates.workflow.yaml`](dependency-updates/fleet-dependency-updates.workflow.yaml), [`repo-dependency-update.workflow.yaml`](dependency-updates/repo-dependency-update.workflow.yaml), [`dependency-updater.agent.yaml`](dependency-updates/dependency-updater.agent.yaml), [`example-large-eu.model.yaml`](dependency-updates/example-large-eu.model.yaml), [`fleet-change-control.policy.yaml`](dependency-updates/fleet-change-control.policy.yaml), [`cve-2026-31337.run.yaml`](dependency-updates/cve-2026-31337.run.yaml) |

Check one directory:

```sh
node conformance/awp-check.mjs check --verify-digest examples/use-cases/incident-remediation/*.yaml
```

The checker reports three warnings, each explained by a comment at the place: two
`lint.approval-condition-on-step-output` in `incident-remediation.workflow.yaml` and one
`http.retry-not-idempotent` in `support-triage.workflow.yaml`.

## Incident remediation

Directory: [`incident-remediation/`](incident-remediation/)

**Design.** The only model is a read-only diagnostician, a referenced `Agent` with MCP tools for
cluster state and metrics. Its step `diagnose` writes a plan that must match a schema: one of
restart, scale, rollback or none, with the state to return to. An input step asks the on-call
engineer for an acknowledgement and thereby chooses which of two approval steps is asked (on-call
or escalation group). The change itself is one of three tool steps on an MCP server; their
arguments come from the workflow inputs and the checked plan, and no agent has that server as a
tool source. The diagnostician verifies recovery in a second step. If the workload did not
recover, tool steps page the on-call engineer and restore the previous state. A workflow step
starts the child `incident-postmortem`, in which a model without tools writes a draft and one
HTTP request files it. In production every non-read action also needs an approval, by the
environment (`approval-required`) and by the platform policy.

**Not expressible in `v1`.**

| Requirement | Gap |
| --- | --- |
| Page the on-call engineer and revert when a change step or the verification fails, times out or is cancelled | G13 |
| An approval that goes to a second group after ten minutes | G112 |
| An approval bound to the arguments of the action; one approval of the plan instead of one per action in production | G114 |
| An approval that a condition on model output cannot remove; a condition "an approval was given"; a policy condition on an input or a tool argument | G97 |
| Separation of duties for every approval of an execution, including those of a policy rule | G100 |
| Give the verifier and the post-mortem the result of whichever change step ran | G120 |
| The environment of the child, typed values passed to it, a child that needs no trigger of its own | G101 |
| Map the alert to inputs, defined filter semantics, no second execution for the same deployment | G41, G42, G43, G116 |
| A risk level and a start environment per environment or trigger | G118 |
| Organisation rules that demand a budget or an audit mode | G115 |
| Reuse the action groups of the referenced `Agent` in the workflow | G111 |

Without an entry in the gap list: the policy selects on the action group `production.deploy`, and
which tools that group contains is decided by the workflow the policy is meant to control.

**Extension fields.** None.

## Staged release

Directory: [`release-pipeline/`](release-pipeline/)

**Design.** `service-release` builds, tests and scans in command steps. An agent, a referenced
`Agent` with read-only access to the source repository, writes release notes and a risk level;
both outputs have a schema. A command step that fails on purpose stops the release when the scan
found a critical vulnerability. Three workflow steps then start the child `service-deploy`, once
per environment. An approval step by a release manager guards the input that skips the staging
soak. `service-deploy` contains no model: a command step checks the environment, a tool step sends
the rollout request to an HTTP API, a command step sleeps for the soak time, a tool step reads the
service level status, and a tool step restores the previous revision if it is not healthy. In
production the rollout request needs two release managers (rule of the policy
`deploy-production`, which shows them the arguments of the request), and a high risk also needs a
security reviewer (approval step). Publishing the notes and the message in the organisation's
own chat are tool steps of the parent; nothing leaves the organisation, and external transfer is
denied.

**Not expressible in `v1`.**

| Requirement | Gap |
| --- | --- |
| Roll back when the metric check itself fails or the execution is cancelled | G13 |
| One approval that needs two release managers and one security reviewer | G100 |
| An approval step bound to the image digest that is deployed | G114 |
| The environment of each child execution; boolean values passed to a child; a child that cannot be started directly | G101 |
| No second release of the same service at the same time | G116 |
| Per environment: the deploy credential, the API host, the network destinations and the included policy | G118 |
| A soak time without a container that sleeps | G117 |
| Stop the execution by a condition; mark an execution that rolled back as failed | G120 |
| Restrict who may set the input that skips the soak | G115 |
| A plain-text output (the image digest) with a schema | G123 |
| One declaration of the MCP server that the workflow and the referenced `Agent` both use; a policy rule on agent actions that is certain not to match tool steps | G111 |

Without an entry in the gap list: network destinations per step. The hosts listed for the tool
steps are open to the command steps as well.

**Extension fields.** Placeholders that no runtime implements:

| Field | Where | Stands for |
| --- | --- | --- |
| `x-example-concurrency` (`key`, `policy`) | `spec.extensions` of `service-release` | At most one execution per service (G116). |
| `x-example-environment` | `workflow.extensions` of the three workflow steps of `service-release` | The environment of the child execution (G101). A runtime that ignores it runs the child in `dev`, and the first step of the child then fails for staging and production. |

## Support ticket triage

Directory: [`support-triage/`](support-triage/)

**Design.** No model holds a tool. A tool step reads the ticket from the help desk API, and a
command step removes payment data before any model sees the text. A referenced `Agent`
classifies the ticket (small model), two tool steps read the customer and the orders from an MCP
server with output schemas that drop every other field, and an inline agent drafts the reply
(large model). An input step asks a support agent to review when payment data was found, the
draft proposes a refund above 100 EUR, the drafter is unsure or the classification confidence is
low; the reviewer sends an edited reply or escalates. The reply goes out through the child
`support-reply-delivery`: a remote A2A agent translates it if needed, a tool step sends it once
and a tool step sets the ticket status. An escalated ticket is assigned to the second level by a
tool step. The policy `support-data-protection` keeps personal data in the EU and denies payment
data to every step but the scrub step.

**Not expressible in `v1`.**

| Requirement | Gap |
| --- | --- |
| A review that model output cannot skip | G97 |
| A reviewer who edits the draft in place and approves it; field access below the answer without declaring the output twice | G113 |
| Start from the ticket event with the ticket identifier; queueing and deduplication of events | G41, G43, G116 |
| Delete ticket text after 30 days | G119 |
| A time limit for the automated part that excludes the wait for the reviewer; a budget in the currency of the model price | G109 |
| What the remote agent receives and how its result becomes an output; external transfer allowed for the customer mail only | G121 |
| An idempotency header on the request that sends the reply | G122 |
| "The translation if there is one, otherwise the original" in one step | G120 |
| A schema for the translated text | G123 |
| A child that is started by a workflow step only | G101 |
| Escalate when a step fails | G13 |

Without an entry in the gap list: a data class of its own for payment data (it is mapped to
`restricted`), and network destinations per step (the help desk host is open to the scrub
command).

**Extension fields.** Placeholders that no runtime implements, both on the event trigger of
`support-triage`:

| Field | Stands for |
| --- | --- |
| `x-example-input-mapping` | The input `ticket_id` taken from the event data (G41). A runtime that ignores it cannot start the workflow from the event, because the input is required. |
| `x-example-concurrency` (`maxRunning`, `onLimit`, `deduplicateBy`) | A limit on running executions with a queue, and one execution per ticket (G43, G116). |

## Fleet dependency updates

Directory: [`dependency-updates/`](dependency-updates/)

**Design.** The requirement is a workflow step with `forEach` over the repositories of a team,
which `v1` forbids. The parent `fleet-dependency-updates` therefore lists the repositories with a
tool step, starts the child for one canary repository with a workflow step, and then runs a
command step with `forEach` whose item runs create a `WorkflowRun` for the child through the
runtime's own interface and wait for it, five at a time. A tool step lists the open pull requests
by label, an agent without tools writes the report, and a tool step posts it to a chat service
outside the organisation, which the policy `fleet-change-control` makes subject to the approval of
an engineering lead. The child
`repo-dependency-update` scans in a command step; an agent without tools writes a plan; a
referenced `Agent` with read-only access works out the file changes and may ask a maintainer once
about a major version; tool steps on the HTTP API of the Git host commit to a branch whose name
pattern `argsSchema` checks, and open the pull request. Tests run in command steps, with up to two
fix attempts by the agent. Nothing merges: the manifest declares no such operation, and the
policy `fleet-change-control` denies it.

**Not expressible in `v1`.**

| Requirement | Gap |
| --- | --- |
| One child execution per repository, started by the workflow | G125 |
| The children under the action `workflow.start`, the parent's budget, its cancellation and its audit trail | G102, G128 |
| Read the pull request URL or the failure reason of a child in the parent | G126 |
| Continue with the other repositories when one fails | G127 |
| React to a failed test run; fail an execution whose tests never passed | G13, G120 |
| A policy rule "no push to the default branch" | G97 |
| A time limit that excludes the wait for the maintainer and for the approval of the report | G109 |
| Retry the commit and the pull request safely; `resources` for an HTTP operation | G122, G131 |
| Hand a large lock file from a model to a tool step | G130 |
| A workspace shared between steps; a secret for single command steps and a defined variable name for it | G12, G87, G05 |

Without an entry in the gap list: a loop ("test, fix, test again" is unrolled), an image or a
command chosen per execution (one image serves all languages), and permissions per command step
(the scanner and the repository's own test code share one network and filesystem rule set), and
answerers of a question that depend on the repository (`humanInput.answerers` takes no expression,
so one role stands for all maintainers).

**Extension fields.** None. The command step `dispatch` calls a command-line client of the runtime
(`awp-run`) that is an assumption of this example and not part of the protocol.

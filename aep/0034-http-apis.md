# AEP-0034: HTTP APIs (`spec.httpApis`)

| | |
| --- | --- |
| **AEP** | 0034 |
| **Title** | HTTP APIs (`spec.httpApis`) |
| **Authors** | AI agent on behalf of @agenticworkflowprotocol |
| **Shepherd** | Project lead (proposed; not an author, [aep-process 5.1](../docs/aep-process.md#51-review-before-acceptance)) |
| **Type** | Specification |
| **Status** | Final (accepted by lead decision [D27](../docs/decisions.md#d27-http-apis-are-the-first-addition-to-v1) as a compatible addition to `v1`, without the external review of D16 and without a Final Comment Period) |
| **Reviewer roles needed** | runtime implementer, security reviewer (SSRF, credential handling), API practitioner. None identified yet; the review is owed ([aep-process 5.1](../docs/aep-process.md#51-review-before-acceptance)). |
| **Owner decisions** | [D27](../docs/decisions.md#d27-http-apis-are-the-first-addition-to-v1) (2026-12-26) |
| **Target API version** | `v1` (spec section 5.5.5, compatible addition) |
| **Profiles affected** | new profile `http`; `core` (tool steps) unchanged |
| **Created** | 2026-12-26 |
| **Discussion** | issue to be opened |
| **Supersedes** | - |
| **Superseded-by** | - |

## Summary

Add `spec.httpApis`: a workflow declares an HTTP API (for example REST endpoints) with a base URL,
a credential reference and a list of operations, each with a fixed method and path. A tool step
calls an operation by name, exactly like a tool of an MCP server. The runtime sends one HTTP
request; no model and no MCP server are involved.

## Motivation

Tool steps ([AEP-0012](0012-tool-steps.md)) let a workflow read from and write to a system without
giving a model access to it. In `v1` a tool step can call a tool of an MCP server or a built-in
tool of the runtime. A system that only offers an HTTP API therefore needs one of these first:

- an **MCP server** in front of the API: one more component to build, deploy, secure and audit,
  only to forward a request; or
- a **built-in tool** of one runtime: the manifest is no longer portable, and the request that the
  tool sends is not visible in the manifest; or
- a **command step** with `curl`: it needs a sandbox with network access and the credential in its
  environment, and action-level rules cannot see what the command does.

Most systems that workflows integrate (ticket systems, source hosting, chat, internal services)
offer an HTTP API. A declaration in the manifest makes the integration reviewable: the host, the
method and the path of every request a workflow can make are in the file that is reviewed, signed
and pinned.

The project lead's use case: step 1 reads a ticket (`GET`), step 2 is an agent without tools that
improves the text, step 3 writes the ticket (`PUT`). Steps 1 and 3 validate their data against a
schema. The model never reaches the ticket system.

## Specification

New section 5.5.5 of `v1`. The specification holds the normative text; the tables and rules below summarize it.

`spec.httpApis` declares HTTP APIs whose operations tool steps may call.

| Field | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | Name of the API, referenced by `tool.server` of tool steps. Unique among `spec.httpApis` and `spec.mcpServers`; the first segments of the well-known actions and `command` are reserved. |
| `baseUrl` | string | yes | `https://`, a lower-case DNS host name (no IP address), an optional port and an optional path of literal segments. No user information, query, fragment, percent-encoding, backslash, empty or dot segment, parameter or expression. |
| `auth.secretRef` | string | cond. | REQUIRED when `auth` is present: the credential (spec 7.9). The `scope` of the secret MUST include the name of the API. |
| `auth.scheme` | string | no | `bearer` (default), `basic` or `header`. |
| `auth.header` | string | cond. | REQUIRED for `scheme: header` and only allowed there. |
| `headers` | list | no | Fixed request headers (`name`, `value`). Not expression-enabled; no credentials; reserved names are rejected. |
| `operations` | list | yes | At least one operation. |

| Field of an operation | Type | Req. | Description |
| ----- | ---- | ---- | ----------- |
| `name` | string | yes | The `tool.name` of a tool step. Unique within the API. |
| `description` | string | no | Free text. |
| `method` | string | yes | `GET`, `POST`, `PUT`, `PATCH` or `DELETE`. |
| `path` | string | yes | Path below `baseUrl`; `{name}` is a path parameter. No query, fragment, percent-encoding, backslash, empty segment or segment `.` or `..`. |
| `query` | list of string | no | Arguments sent as query parameters. |
| `body` | string | no | Argument whose value is the JSON request body. Not allowed for `GET`. |

Rules (spec 5.5.5, items 1 to 8):

1. **Parameters.** Path parameters, `query` names and the `body` name are the parameters of an
   operation; each name occurs once. A tool step MUST NOT pass another argument and MUST pass every
   path parameter.
2. **Tool step.** `tool.server` names the API, `tool.name` the operation. All rules of tool steps
   (spec 5.6.7) apply; the action identifier is `<api>.<operation>`. Agents cannot use HTTP APIs.
3. **Request.** The URL is `baseUrl` plus `path`, joined as text and never resolved as a URI
   reference; path and query arguments are percent-encoded (UTF-8) so that an argument cannot add
   a path segment or a parameter; the body is JSON. No argument and no expression can set a
   header. The request is built before permissions and approvals are evaluated. A `null` query or
   body argument is not sent.
4. **Fixed target.** Only the scheme, host and port of `baseUrl`; no redirects; TLS verification;
   the operator can restrict hosts, and loopback, link-local and private addresses are refused by
   default, checked on the connection. With `permissions.network.egress: deny`, the host MUST be
   in `allowHosts`.
5. **Credential.** Only from `auth`, only to the scheme, host and port of `baseUrl`, redacted
   everywhere else, also in the form in which it is sent.
6. **Result.** `2xx` is success: JSON becomes structured content, anything else text. Every other
   status code, a transport error or an oversized response fails the step with `toolError`.
7. **Retries.** `retries` send the request again; a lint warning for `POST` and `PATCH`.
8. **No binding.** An HTTP API is always declared in the manifest.

Related changes: section 3.3 (profile table), 5.5.3 (action identifier), 5.6.7 (`tool.server`,
profiles), 7.5.1 (`allowHosts`), 7.9 (secret scope), 10.4 (`httpStatus` in `tool.executed`), 11.2
(profile `http`), 12 (security considerations), 14.6 (additions to `v1`).

## Examples

```yaml
apiVersion: awp.agenticworkflowprotocol.org/v1
kind: Workflow
metadata:
  name: ticket-reader
spec:
  version: 0.1.0
  owner:
    team: service-desk
  classification: internal
  secrets:
    - name: JIRA_TOKEN
      source: secret-manager
      scope: [jira]
  httpApis:
    - name: jira
      baseUrl: https://tickets.example.com/rest/api/3
      auth:
        secretRef: JIRA_TOKEN
      operations:
        - name: getTicket
          method: GET
          path: /issue/{id}
          query: [fields]
  agents:
    - id: summarizer
      model:
        provider: example-provider
        name: example-model
  workflow:
    - id: read
      type: tool
      tool: { server: jira, name: getTicket }
      args:
        id: ABC-123
        fields: summary,description
      outputs:
        - name: ticket
    - id: summarize
      agent: summarizer
      dependsOn: [read]
      task: "Summarize this ticket: ${{ steps.read.outputs.ticket }}"
  permissions:
    default: deny
    tools:
      jira.getTicket:
        allow: true
```

The request of step `read` is `GET https://tickets.example.com/rest/api/3/issue/ABC-123?fields=summary%2Cdescription`
with `Authorization: Bearer <value of JIRA_TOKEN>`.

The complete read, optimize, write example:
[spec/v1/examples/ticket-optimizer-http.workflow.yaml](../spec/v1/examples/ticket-optimizer-http.workflow.yaml).

## Schema changes

`schema/awp.v1.json`: new definitions `HttpApi` and `HttpOperation`, new property
`WorkflowSpec.httpApis`, changed descriptions of `ToolCall`. No other API version changes.

Semantic rules (reference checker, `schema/README.md`):

| Code | Severity | Rule |
| --- | --- | --- |
| `profile.unsupported` | error | `spec.httpApis` and tool steps on an HTTP API need the profile `http`. |
| `name.duplicate` | error | API names are unique among HTTP APIs and MCP servers; operation names and header names are unique within an API. |
| `secretRef.undeclared`, `secretRef.scope` | error | `auth.secretRef` names a declared secret scoped to the API. |
| `http.header-reserved` | error | A fixed header or `auth.header` uses a reserved name. |
| `http.name-reserved` | error | The name of an HTTP API is the first segment of a well-known action, or `command`. |
| `http.port-invalid` | error | The port of `baseUrl` is not between 1 and 65535. |
| `http.path-invalid` | error | A path, or the path of `baseUrl`, has a segment `.` or `..`. |
| `http.parameter-duplicate` | error | An argument name occurs more than once in path, query and body. |
| `http.body-not-allowed` | error | A `GET` operation declares `body`. |
| `http.host-not-allowed` | error | Network egress is denied and `allowHosts` does not list the host of `baseUrl`. |
| `http.operation-unknown` | error | A tool step names an operation that the API does not declare. |
| `http.argument-unknown` | error | A tool step passes an argument that is not a parameter. |
| `http.argument-missing` | error | A tool step passes no argument for a path parameter. |
| `http.not-a-tool-source` | error | An agent lists an HTTP API as a tool source. |
| `http.retry-not-idempotent` | warning | `retries` on a `POST` or `PATCH` operation. |

## Conformance impact

- New profile `http` (depends on `core`). `spec.httpApis` and tool steps on an HTTP API belong to
  it (spec 3.3). A runtime without the profile rejects such a manifest.
- 60 new cases in `conformance/v1/` (suite version `0.2.0`): 7 valid and 53 invalid. The invalid
  cases cover each semantic rule above and each schema constraint: the host grammar (IP address,
  number, upper case, non-ASCII, parameter or expression in the host, backslash), port, user
  information, query, fragment, percent-encoding, empty and dot segments in `baseUrl` and `path`,
  method, headers, `auth`, reserved names, unknown fields and the profile.
- `defaults.profiles` of the index lists `http`.
- The example `ticket-optimizer-http.workflow.yaml` is checked with the examples of `v1`.
- Runtime tests (request construction, encoding, redirects, credential scope, result rules) do
  not exist: there is no runtime test suite yet.

## Compatibility and migration

Compatible addition to `v1` (spec 14, [aep-process 6.1](../docs/aep-process.md#61-api-versions)
rules 1 and 2): `spec.httpApis` is optional, and its absence keeps the previous meaning. Every
manifest that was valid stays valid with the same meaning. A manifest that uses the field was
invalid before (unknown field) and is rejected by a runtime or validator that does not know the
addition; it is never ignored.

One case changes its diagnostics without changing validity: a `tool.server` that names an HTTP API
was treated as an unresolved MCP server before; such a manifest was already invalid because
`spec.httpApis` was an unknown field.

No migration is needed. The alpha versions do not get the field.

## Security considerations

- **Server-side request forgery.** The target host is a literal in the manifest and cannot come
  from an input, a step output or a model. The grammar of `baseUrl` and `path` is narrow on
  purpose: a lower-case DNS name, no IP address, no percent-encoding, no backslash, no empty or
  dot segment. A URL library therefore cannot read another host or path than a reviewer does
  (an independent review before the merge found that the first draft allowed this). Path and
  query arguments are percent-encoded and redirects are not followed. What remains: a manifest
  author can name an internal host, and a public name can resolve to an internal address. The
  runtime must let its operator restrict hosts and must refuse loopback, link-local and private
  addresses by default, checked on the connection. This AEP does not standardize the format of
  that restriction.
- **Reserved names.** An API cannot be named like the first segment of a well-known action
  (`shell`, `git`, ...), so a rule on `shell.execute` or `git.push` never governs an HTTP request
  by accident. MCP server names do not have this rule in `v1`; adding it there would be
  incompatible.
- **Credentials.** A credential is a secret reference with a scope that names the API. It is sent
  to the host of `baseUrl` only. Fixed headers cannot carry credentials under the reserved names;
  a credential in a custom fixed header is still possible and is a review finding, not something
  the schema can detect.
- **Model-produced arguments.** An agent step may produce the value of an argument. `argsSchema`
  with `pattern`, `maxLength` and `additionalProperties: false` is the control; identifiers
  (which ticket, which repository) should come from tool steps or inputs.
- **Responses** are untrusted input for later model invocations (prompt injection), like every
  tool result. An output `schema` limits what reaches the next step.
- **Non-idempotent requests.** A retry or a re-run can repeat a `POST`. The lint warning names
  it; idempotency keys are out of scope.
- **Agents.** HTTP APIs are not tool sources. A model cannot choose an operation or its
  arguments freely; this keeps the first version small and is the reason for item 2.

## Privacy considerations

Arguments and responses can contain personal data. The existing rules apply: data classification
of outputs (spec 7.2), `audit.payload` for arguments in events (spec 10.2), data residency for the
model invocations that later receive the response (spec 7.3). The host of an HTTP API is not
covered by `dataPolicy` region rules; an organization that needs this must enforce it in the
allow list of hosts.

## Compliance note

None. The addition gives organizations one more reviewable control point; it does not make a
system compliant with any regulation.

## Alternatives

- **OpenAPI document reference.** Point to an OpenAPI description and call operations by
  `operationId`. Rejected for now: the manifest would no longer show the requests, the document
  would need pinning and a subset definition, and runtimes would need an OpenAPI implementation.
  A later AEP can generate `spec.httpApis` from OpenAPI or add a reference.
- **Free request in the step** (`http: { url, method, headers, body }` with expressions). Rejected:
  an expression in the URL or a header is the server-side request forgery and credential leak
  this proposal avoids, and permissions would have no stable action identifier.
- **A kind `HttpApi`** shared between workflows. Deferred, like kind `McpServer`
  ([AEP-0031](0031-mcp-server-kind.md)): it needs the reference and binding model first.
- **HTTP APIs as agent tool sources.** Deferred: it needs argument schemas per operation as tool
  descriptions and a decision on which model output may reach a URL.
- **Only built-in tools.** That is the status quo; see Motivation.

## Implementation status

- Reference checker in this repository: schema, semantic rules and conformance cases (2079 cases
  pass in `npm test`).
- `@agenticworkflowprotocol/validator` and `@agenticworkflowprotocol/editor`: support follows this
  change, as the Code of Conduct requires.
- No runtime executes HTTP APIs. The request rules are untested against an implementation.

## Open questions

1. Response size limit and timeouts are implementation-defined. Should the manifest be able to
   lower them (`maxResponseBytes`)?
2. Should an operation carry its own `argsSchema` and result schema, so that every step on it is
   checked the same way?
3. Pagination, `multipart/form-data`, non-JSON bodies, percent-encoded literal paths, IP address
   hosts and response headers as outputs are not covered.
7. Static checks of literal arguments (an empty path argument, a `null` path argument) and a
   lint for a body that references an output without a schema.
4. Authentication beyond a static secret (OAuth 2.0 client credentials, request signing, mTLS).
5. A standard allow list of hosts on the runtime side, and whether `dataPolicy` should cover the
   region of an HTTP API.
6. HTTP APIs as tool sources of agents.

## Decision

2026-12-26: accepted by the project lead as a compatible addition to `v1`
([D27](../docs/decisions.md#d27-http-apis-are-the-first-addition-to-v1)). The external review
required by D16 and the Final Comment Period did not take place. Because `v1` is stable, a design
error in this addition can only be corrected compatibly or in `v2alpha1`.

## References

- [AEP-0012: Tool steps](0012-tool-steps.md), [AEP-0003: Typed handoffs](0003-typed-handoffs.md)
- [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986), [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110) (HTTP semantics, idempotent methods)
- OWASP: Server-Side Request Forgery Prevention Cheat Sheet

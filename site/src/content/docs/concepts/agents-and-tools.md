---
title: "Agents and tools"
description: "Agents, models, MCP tool sources and action identifiers."
---

```yaml
agents:
  - id: fixer
    model:
      provider: ollama
      name: qwen3
    tools:
      - type: mcp
        server: github
```

- An agent has an `id`, a `model` object, instructions and tools. The model object is inline (`provider`, `name`, optional `version`, `region`, `approval`) or a reference to a `Model` manifest (`ref`, optional `profile`); both forms may set `parameters` such as `temperature` or `maxOutputTokens`.
- Agents can be defined inline, referenced by name from an `Agent` manifest (`ref: {name, version?, digest?}`; the `security` profile requires `version` or `digest`), or be remote agents over A2A.
- A step can also call one tool without any agent or model: a tool step (`type: tool`).
- Every tool call is an **action** with an identifier such as `github.create_pull_request`. Permissions, policies and approvals all work on action identifiers; action groups map many tools to one name like `git.merge`.

Normative text: [Agents](/specification/v1/#54-agents), [Tools and action identifiers](/specification/v1/#55-tools-and-action-identifiers), [Kind Agent](/specification/v1/#6-kind-agent), [Kind Model](/specification/v1/#61-kind-model), [References](/specification/v1/#313-references).

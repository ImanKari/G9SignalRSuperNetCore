---
name: g9-signalr
description: Maintains G9SignalRSuperNetCore - typed SignalR hubs and clients for .NET, TypeScript and Lynx (four NuGet, two npm packages, one version). Use for any change, test, release or hosting question in this repository, or when an app's real-time connection misbehaves.
---

# G9SignalRSuperNetCore

Read `AGENTS.md` first, then this router, then **only** the references your task names. References live in
`.agents/skills/g9-signalr/references/`; paths are from the repository root.

## Pick the job

| Job | Read |
|---|---|
| Any change at all: the rules, the definition of done | `working.md` |
| Change the server (hub bases, filter, policies, stores) | `server.md`, then `working.md` |
| Change the .NET client or the generated client | `client-dotnet.md`, `source-generator.md` |
| Change the TypeScript client (keep it the twin of .NET) | `parity.md` |
| Change the Lynx package or its native module | `lynx.md`, `lynx-native.md` |
| File upload or download (either side) | `transfers.md` |
| Run the right tests for what you changed | `testing.md` |
| Release a version, upgrade the consumers | `release.md` |
| Put a hub behind IIS, nginx, a load balancer, a tunnel; TLS on phones | `hosting.md` |
| Something misbehaves: a symptom to look up | `troubleshooting.md` |

## Pick the topic

| Topic | Reference |
|---|---|
| Packages, layers, the repository map, naming, public API | `architecture.md` |
| Rules of every change, done means every side, git, knowledge upkeep | `working.md` |
| Hub bases, registration, policy attributes, error codes, scaling, thread safety | `server.md` |
| The .NET client: reconnect, stateful reconnect, WebSockets first, quality, MessagePack | `client-dotnet.md` |
| The Roslyn generator: layouts, output, diagnostics G9001-G9007, constructor-time hooks | `source-generator.md` |
| The TypeScript twin, PARITY.md, `parity.test.ts`, deliberate differences | `parity.md` |
| Lynx runtime limits, transports, URL shim, network gate, host setup | `lynx.md` |
| The native module contract, codegen, Android bridge types, iOS, Lynxtron, proofs | `lynx-native.md` |
| Resumable upload and download: protocol, ownership, cleanup, guarantees | `transfers.md` |
| Test map by change, commands, interop, device proofs | `testing.md` |
| Version coordinate, pipeline order, tags, npm, consumers | `release.md` |
| IIS, nginx, load balancers, forwarded headers, tokens on WebSockets, mobile TLS | `hosting.md` |
| Symptom -> cause -> fix | `troubleshooting.md` |

People-facing documentation is `README.md` (packed into every NuGet package), the package READMEs under
`js/packages/*/README.md` and `js/packages/client/PARITY.md`. History: `CHANGELOG.md`.

## Keep it true

After every task: correct what turned out wrong, add what the next agent needs next to the rule it changes, delete what
went stale, then `node scripts/skills.mjs`. Every report ends with a `Knowledge:` line (`working.md`).

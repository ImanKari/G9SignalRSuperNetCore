# Architecture: packages, layers, repository map

## Contents
- Six packages, one version
- How a call flows
- The repository
- Dependencies that matter

## Six packages, one version

| Package | Where | What | Targets |
|---|---|---|---|
| `G9SignalRSuperNetCore.Server` | `G9SignalRSuperNetCore/G9SignalRSuperNetCore.Server/` | Hub bases, JWT pipeline, sessions, policy attributes and the hub filter, file transfer service, connection index; **embeds the source generator** under `analyzers/dotnet/cs` | net10.0 |
| `G9SignalRSuperNetCore.Client` | `…/G9SignalRSuperNetCore.Client/` | Client bases (anonymous, JWT), reconnect policy, connection options, quality monitor, uploader/downloader | net10.0, netstandard2.1 (Unity 6) |
| `…Server.MessagePack` / `…Client.MessagePack` | `…/G9SignalRSuperNetCore.{Server,Client}.MessagePack/` | Opt-in binary hub protocol (Nerdbank.MessagePack + PolyType shapes), offered next to JSON | net10.0 |
| `@g9tm/signalr-supernetcore-client` | `js/packages/client/` | The TypeScript twin of `.Client` (`G9Client`, `authorize`, transfers, quality); `./node` adds `nodeFileSystem` | ES2019: browsers, Node 18+, Lynx |
| `@g9tm/signalr-supernetcore-lynx` | `js/packages/lynx/` | Lynx platform layer: native WebSocket + files (Android Kotlin, iOS Objective-C, Lynxtron/Node), URL shim, `createLynxClient`, network gate | Lynx 4.x |

`<G9PackageVersion>` in `G9SignalRSuperNetCore/Directory.Build.props` is the single version coordinate (`release.md`).

## How a call flows

```
server:  G9AHubBase<THub,TClient>  (+ WithJWTAuth / WithSession / WithSessionAndJWTAuth)
         G9CHubFilter (singleton): rate limits (token buckets), connection limits, role/claim/permission guards,
                                   telemetry spans, presence; reads attributes once into a per-method cache
         DI services: IG9SessionStore<T>, IG9UploadService, IG9UserConnectionIndex, IG9HubPermissionHandler
         routes: /AuthHub (JWT issue, per-IP throttle) -> protected hub ([Authorize])
wire:    WebSockets / SSE / long polling; JSON or MessagePack
client:  generated {Hub}Client : G9SignalRSuperNetCoreClient(<WithJWTAuth>)
         client.Server.Method(...) -> HubConnection.InvokeCoreAsync / SendCoreAsync ([G9AttrOneWay]) / StreamAsyncCore
         listeners: generated typed Connection.On<...> calls -> overridable virtual methods
```

- **Server** detail: `server.md`. **Generated client**: `source-generator.md`. **.NET client**: `client-dotnet.md`.
- The TypeScript client mirrors the .NET client (`parity.md`); the Lynx package supplies what Lynx's background thread
  lacks (`lynx.md`).

## The repository

| Path | Holds |
|---|---|
| `G9SignalRSuperNetCore/G9SignalRSuperNetCore.sln` | The .NET solution (nine projects) |
| `G9SignalRSuperNetCore/G9SignalRSuperNetCore.Server/G9SignalRSuperNetCoreServer.cs` | Every `Add…` registration and `AddSignalRSuperNetCore…Hub` mapping helper |
| `…Server/Classes/{Abstracts,Attributes,Authorization,Connections,Errors,Filters,FileUpload,Helper,Hubs,Sessions}/` | Hub bases, attributes, permission handler, connection index, `G9CErrorCodes`, filter + buckets + counters + telemetry, transfers, JWT factory, auth hub + throttle, session stores |
| `…Client/` | `G9SignalRSuperNetCoreClient.cs` (AOT-safe base), `…WithJWTAuth.cs`, `G9DtClientConnectionOptions.cs`, `G9CClientReconnectPolicy.cs`, `G9CConnectionQualityMonitor.cs`, `G9HubConnectionExtensions.cs`, `FileUpload/` |
| `…SourceGenerator/` | `G9HubClientGenerator.cs` (entry), `G9Parser.cs` (symbols -> model), `G9Emitter.cs` (model -> C#), `G9ClientTwins.cs`, `G9Diagnostics.cs` |
| `…Tests/` | xUnit over a real Kestrel host on loopback, both protocols (`testing.md`) |
| `…Sample.Shared/`, `…WebServer/`, `…ConsoleClient/` | Sample hub (`ChatHub`, `ChatWireShapes`), sample server, Consolonia terminal client with one tab per feature |
| `js/` | npm workspace: `packages/client`, `packages/lynx`, `scripts/` (`check-versions.mjs`, `check-lynx-runtime.mjs`, `lynx-sandbox.mjs`, `pack-all.mjs`) |
| `azure-pipelines.yml` | Build, tests, JS verify + interop + Android checks, NuGet + npm publish, tag, GitHub mirror |
| `scripts/skills.mjs`, `.agents/skills/` | The knowledge and its checker |

## Dependencies that matter

- `Microsoft.AspNetCore.SignalR.Client` 10.0.x (net10.0) and 8.0.x (netstandard2.1): keep both on patched versions — an
  old `SignalR.Common` shows every consumer NuGet audit warning NU1903.
- `Microsoft.Extensions.Http.Resilience` 10.x in the net10.0 client: an app pinning 9.x gets NU1605 (downgrade).
- MessagePack: `Nerdbank.MessagePack.SignalR` + `PolyType` (compile-time shapes, AOT-safe).
- The generator targets netstandard2.0 with `Microsoft.CodeAnalysis.CSharp` 4.14 — a newer Roslyn API breaks consumers
  on older SDKs.
- TypeScript: one peer dependency, `@microsoft/signalr` ^10 or ^11; `@microsoft/signalr-protocol-msgpack` optional.
- Lynx: `@lynx-js/autolink-codegen` 0.6.0 (its Android output needs the fix in `lynx-native.md`), OkHttp 4.12 on Android.

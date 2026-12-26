# Testing: run what the change touches

Test the parts you changed and what they can affect; the whole matrix runs for a release, a cross-cutting change (the
hub filter, the protocol, the native contract, the generator's proxy shape) or when a targeted run surprises you.

## Map: change -> tests

| You changed | Run |
|---|---|
| A policy attribute, `G9CHubFilter`, buckets, counters | `dotnet test … --filter "FullyQualifiedName~RateLimit\|ConnectionLimit\|ClassLevelPolicy\|Permission"` |
| JWT, the authorize route, its throttle | `--filter AuthThrottle` + `npm test -w packages/client` (from `js/`; `authorize.test.ts`, `parity.test.ts`) |
| Uploads / downloads (server or .NET client) | `--filter "Upload"` + `npm test -w packages/client` (uploader, downloader, files, parity) |
| Reconnect, stateful reconnect, WebSockets first, transports | `--filter "ReconnectPolicy\|StatefulReconnect\|TransportSelection"` |
| Connection index, quality, `G9Ping` | `--filter "ConnectionIndex\|ConnectionQuality"` + `qualityMonitor.test.ts` |
| Call semantics, streaming, telemetry | `--filter "CallSemantics\|ResilientStream\|StreamingTelemetry"` |
| MessagePack shapes or protocol | `--filter MessagePackProtocol` + `npm run test:interop -w packages/lynx` |
| Registration helpers | `--filter ServiceRegistration` |
| The source generator | full `dotnet build -c Release` (Sample.Shared consumes it) + `dotnet test` (the tests call the generated client) |
| TypeScript client code | `npm run typecheck && npm test -w packages/client && npm run test:lynxsim` (from `js/`) |
| Lynx JS (`src/*.ts`) | `npm test -w packages/lynx && npm run test:lynxsim -w packages/lynx`; transports -> `npm run test:interop -w packages/lynx` |
| Android Kotlin | `npm run test:android-jvm -w packages/lynx && npm run check:android-module -w packages/lynx` |
| iOS Objective-C | `npm run test:ios-core -w packages/lynx` (the socket core needs a Mac host app: `lynx-native.md`) |
| The native contract | everything in the three rows above + `npm test -w packages/lynx` (bridge-type check) |
| Versions or READMEs | `npm run check:versions` (from `js/`) |
| Skills, AGENTS.md | `node scripts/skills.mjs` |

`dotnet test` here means `dotnet test G9SignalRSuperNetCore/G9SignalRSuperNetCore.Tests -c Release`.

## The full matrix (release, cross-cutting change)

```powershell
dotnet build G9SignalRSuperNetCore/G9SignalRSuperNetCore.sln -c Release   # zero warnings
dotnet test G9SignalRSuperNetCore/G9SignalRSuperNetCore.Tests -c Release
```

```bash
cd js && npm ci && npm run verify            # skills, versions, typecheck, tests, lynxsim, build, Lynx runtime gate
npm run test:interop -w packages/lynx        # the Lynx sandbox against the real sample server (needs the .NET SDK)
npm run test:android-jvm -w packages/lynx
npm run check:android-module -w packages/lynx
npm run test:ios-core -w packages/lynx
```

## How the suites work

- **.NET:** xUnit starts a real Kestrel host on loopback (`G9SignalRSuperNetCore.Tests/Infrastructure/`) and talks to
  it with the generated typed client over JSON and MessagePack. No mocks of SignalR: a test that passes here passed over
  a real socket.
- **Interop:** `js/packages/lynx/test/interop/` runs the Lynx-shaped sandbox against `G9SignalRSuperNetCore.WebServer`:
  {JSON, MessagePack} x {native WS, native WS negotiated, long polling}, plus a negotiate answer without WebSockets.
- **Lynx sandbox:** `js/scripts/lynx-sandbox.mjs` bundles a package and runs it in `node:vm` without WebSocket, `URL`,
  `TextEncoder`, `BigInt` — what release Lynx lacks.
- **Device:** a real Lynx runtime is the only proof for the native module (`lynx.md` § Proving it). Record each proof in
  `js/packages/lynx/Native-Validation-Pending.md`.

## Traps

- The authorize throttle (60/min per IP) is ON once `AddSignalRSuperNetCoreJwt` runs: a test that signs in many times
  from one machine must raise it or turn it off in that test host, not in the library.
- Tests share no static state; two hosts in one process must each get their filter and JWT setup (a regression of this
  once left later hosts without authentication).
- On Windows run the .NET tests from PowerShell or cmd; Git Bash path rewriting breaks some `dotnet` arguments.
- The peer range covers SignalR 10 and 11, the lockfile installs 10: before widening or relying on 11, run the npm suites and
  `test:interop` in a throwaway clone with `@microsoft/signalr` and its MessagePack protocol at 11.

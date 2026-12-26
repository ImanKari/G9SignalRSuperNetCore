# Troubleshooting: symptom -> cause -> fix

## Connecting

| Symptom | Cause | Fix |
|---|---|---|
| 404 / "No Connection with that ID" right after negotiate | Load balancer sent negotiate and connect to different nodes | Sticky sessions on the hub path, or skip negotiation (`hosting.md`) |
| negotiate offers only SSE and LongPolling | IIS without the WebSocket Protocol feature, or a proxy without upgrade headers | Install the feature / fix the proxy (`hosting.md`) |
| `The protocol 'messagepack' is not supported` | Client uses MessagePack, server did not register it | `AddG9SignalRSuperNetCoreMessagePack(shapes)` on the server |
| First call with a type fails, connect worked | That type has no PolyType shape | Add `[GenerateShapeFor<T>]` (`client-dotnet.md`) |
| JWT client fails over MessagePack at authorize | The auth hub takes `object`, which has no shape | Keep the auth connection on JSON (`customConfigureBuilder` only) |
| `Authorize` refused with `G9_RATE_LIMITED` in tests or load runs | The per-IP authorize throttle (60/min, burst 20) | Raise or disable it via `configureAuth` in that host |
| Every client shares one rate limit | Per-IP policies behind a proxy without forwarded headers | `UseForwardedHeaders` with the proxy as known |
| 401 on the WebSocket, negotiate fine | Token sent as a header only; WebSockets carry it as `?access_token=` | Read the query token for the hub path (`hosting.md`) |
| Reconnects every N seconds, no server error | An idle timeout on the path shorter than the keep-alive | Make the timeouts agree (`hosting.md`) |
| Phone: "Trust anchor for certification path not found", browser fine | Old Android root store, no AIA fetching | Serve the full chain; app-side root for that host (`hosting.md`) |
| After a network cut, the next connect takes 10-20 s | Old TS client waited out a grown back-off | 2.13+: `start()` connects at once; call it when the network returns |
| TS client without negotiation: 15 s until it is back after the server closed the connection itself (`Context.Abort()`) | Open bug: the immediate restart overlaps SignalR's own stop, the new socket opens but sends no handshake until the server's 15 s handshake timeout ends it (same on SignalR 10 and 11; a network cut is not affected) | None yet; it recovers by itself |
| A device that moved networks never reconnects (.NET, WebSockets first) | The automatic-reconnect loop keeps direct WebSockets | The next `ConnectAsync` falls back; leave the option off if that matters |

## Lynx

| Symptom | Cause | Fix |
|---|---|---|
| "cannot read property 'endsWith' of undefined" on negotiated connects | Android Lynx's incomplete `URL` | `installUrlShim()` (automatic in `createLynxClient` when negotiating) |
| `?_pairs=` in the negotiate URL | Runtime `URL` mixed with our `URLSearchParams` | Shim both as a pair (2.12+) |
| The module exists but has no methods in JS | One Android `@LynxMethod` takes `Object`/`Any?` | `npm run codegen` (runs the bridge-type fix); `check:android-module` (`lynx-native.md`) |
| Lynx runtime error 201 on a handshake failure | A throwing WebSocket listener re-thrown | Fixed in 2.11: listeners log, never re-throw |
| Release build: "WebSocket is not defined" | Release Lynx has no WebSocket | Link the native module; use `createLynxClient` |
| Lynxtron: a refused connect never ends | Node 22's WebSocket reports `error`, never `close` | The bridge closes it itself (2.10+); update |
| iOS: module not found | No self-registration in Lynx | `[config registerModule:G9SignalRLynxModule.class]` |
| Android debug build cannot reach a self-signed dev server | The module's own OkHttp client trusts the system only | `G9SignalRLynxModule.useHttpClient { appClient }` with a debug-only trust for that host |

## Building and releasing

| Symptom | Cause | Fix |
|---|---|---|
| NU1903 in every consumer | An old `Microsoft.AspNetCore.SignalR.Client` pulls a vulnerable `SignalR.Common` | Move both client targets to patched versions; release |
| NU1605 in a consumer | The app pins `Microsoft.Extensions.Http.Resilience` 9.x | Consumer moves the pin to 10.x |
| `npm run check:versions` fails | A copy of the version was missed | Bump the listed places (`release.md`) |
| `parity.test.ts` fails "finds the .NET sources" | A .NET file the test reads moved | Update the paths at the top of the test |
| Tag step warns `TF401027` | The build identity lacks Contribute | Allow Contribute and Create tag (`release.md`) |
| A hub's `G9Ping` compile warning | The consumer declared its own `G9Ping` | Rename the consumer's method |
| Typed client connects to `/<ClassName>` | A pre-2.6 generator; hub and client in one project | Upgrade; map the hub at its `Route` |

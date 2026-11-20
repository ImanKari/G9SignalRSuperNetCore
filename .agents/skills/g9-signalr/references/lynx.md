# Lynx: the client on Lynx's background thread

`@g9tm/signalr-supernetcore-lynx` (`js/packages/lynx/`) makes the TypeScript client work on Lynx (Android, iOS,
Windows/macOS through Lynxtron, Lynx for Web). Host setup for an app: `js/packages/lynx/README.md`. The native half:
`lynx-native.md`.

## Lynx is not the web

The background thread has no `BigInt`, `Intl`, `TextEncoder`/`TextDecoder`, `btoa`/`atob`, usable `URL`, `Blob`,
`crypto`, `performance`, `queueMicrotask`; timers are bundle-scope identifiers, never `globalThis.setTimeout`.
**Release builds have no WebSocket** (the devtool's module is debug-only and text-only), so the native module supplies a
binary one. Android Lynx 4.1 HAS a global `URL` without a usable `pathname`: every negotiated connection failed with
"cannot read property 'endsWith' of undefined" until `installUrlShim()` probed instead of checking presence. The shim
replaces `URL` and `URLSearchParams` as a PAIR (SignalR copies `url.searchParams` into a new `URLSearchParams`; mixing
the runtime's with ours produced `?_pairs=`).

Guards that run in `npm run verify`: `npm run test:lynxsim` bundles the packages and runs them in a Lynx-shaped
`node:vm` sandbox (`js/scripts/lynx-sandbox.mjs`), and `npm run check:lynx` (`js/scripts/check-lynx-runtime.mjs`) scans
sources and `dist/` for forbidden globals and syntax newer than ES2019.

## Transport choice (`createLynxClient`, `src/client.ts`)

| Situation | Choice | Behaviour |
|---|---|---|
| native module present | `native-websocket` | `G9LynxWebSocket`, `skipNegotiation: true` — token in `?access_token=` (the hub's JWT bearer events must read it), `headers` reach the upgrade |
| same, `skipNegotiation: false` | `native-websocket-negotiated` | negotiate over Lynx `fetch` first (Azure SignalR Service, stateful reconnect), URL shim installed |
| same, `longPollingFallback: true` | `native-websocket-or-long-polling` | negotiate `WebSockets \| LongPolling`: the socket when offered and it opens, else long polling over `fetch` (a host without WebSockets, a proxy refusing the upgrade) |
| no module, a platform WebSocket | `platform` | SignalR's normal negotiation (Lynx for Web) |
| neither | `long-polling` | works wherever Lynx has its HTTP service; every server message costs a poll |

SignalR builds an HTTP client even when it never sends a request: without `fetch` `createLynxClient` supplies one that
refuses, so a native-WebSocket connection still works. `onTransportChosen(choice)` reports the choice — log it in apps.
Long polling with MessagePack moved a 32 MB, ~450k-row pull on Android Lynx 4.1: slower, but it works.

## The network gate (tests only)

`setG9NetworkGate(fn)`, `dropG9Sockets(match?)`, `openG9Sockets()` (`src/networkGate.ts`): the gate is asked before every
socket (`kind: 'socket'`) and every HTTP request of the hub connection (`kind: 'http'`: negotiate, long polling), so an
"offline" test cannot quietly fall back to long polling. `dropG9Sockets` closes with 1006 (a lost network), which runs
the real reconnect path. The state lives on `globalThis` so two bundled copies share one gate. Production never sets it;
every check is one null test.

## Errors from listeners

A WebSocket listener that throws is logged, never re-thrown (`src/webSocket.ts`): SignalR throws from its message handler
on a handshake error it already handled, and a re-throw became a Lynx runtime error 201 — crash-report noise for every
transient handshake failure.

## Proving it on a real runtime

Node and the sandbox prove the JavaScript; a device proves the native module. A full sync of a sample app over this
module on an Android emulator (JSON and MessagePack, pushes, streams) is the reference proof. What is still unproven is
listed, with how to prove it, in `js/packages/lynx/Native-Validation-Pending.md`; a row moves to "proven" only with the
command and the date.

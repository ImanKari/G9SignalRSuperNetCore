# The .NET client: connection behaviour

## Contents
- The base classes
- Reconnect
- Stateful reconnect (opt-in)
- WebSockets first (opt-in)
- Quality and waiting
- MessagePack on the client
- netstandard2.1 (Unity)

## The base classes

`G9SignalRSuperNetCoreClient<TSelf, TServerMethods, TListeners>` (`G9SignalRSuperNetCore/G9SignalRSuperNetCore.Client/G9SignalRSuperNetCoreClient.cs`)
and `G9SignalRSuperNetCoreClientWithJWTAuth<…>` (adds `AuthorizeAsync` against the auth route). Generated clients derive
from them (`source-generator.md`). `client.Connection` is the raw `HubConnection`; the base implements
`IAsyncDisposable`. Constructor hooks: `customConfigureBuilder` (the `HubConnectionBuilder`, e.g. MessagePack),
`configureHttpConnection` (`HttpConnectionOptions`: transports, headers, handlers, TLS), and for JWT clients
`customConfigureBuilderForAuthServer` (keep the auth connection on JSON).

## Reconnect

Automatic reconnect is on by default with `G9CClientReconnectPolicy`: 200 ms base, x2 per attempt, 30 s cap, ±15 %
jitter, a 5-minute budget; `NextRetryDelay` is thread-safe. Server timeout 60 s. `StartAsync` always tries at once —
the .NET client has no retry loop of its own (the TypeScript client does; `parity.md`).

## Stateful reconnect (opt-in)

Both sides must opt in: the server mapping (`allowStatefulReconnects: true`, optional
`AddG9SignalRSuperNetCoreStatefulReconnect(bufferBytes)`; SignalR's default buffer is 100,000 bytes per connection) and
the client (`options.UseStatefulReconnect = true` in `ConfigureConnectionOptions`). One side alone gives an ordinary
connection. A resumed connection keeps its id and fires no `Reconnecting`/`Reconnected` and no hub
`OnDisconnectedAsync` — code that re-sends state on `Reconnected` does not run. It covers a break of seconds; an outage
falls through to the normal reconnect. It needs negotiation, so it wins over `WebSocketsFirst`. Buffers are memory:
multiply the buffer by the connection count.

## WebSockets first (opt-in)

`options.WebSocketsFirst = true`: connect straight over a WebSocket (no negotiate, no sticky session needed); on a refused
or broken upgrade (404/400/502, reset, timeout, no platform WebSocket) the same `ConnectAsync` retries once with
negotiation and the transports `configureHttpConnection` left. No second attempt on 401/403, a hub handshake
`HubException`, the caller's cancellation, a disposed connection or a concurrent start. `StateChanged`: `Connecting` ->
`TransportFallback` -> `Connected` / `ConnectFailed`. The connection object is not rebuilt (handlers, timeouts and an
uploader built on it survive). SignalR's own automatic-reconnect loop keeps the settings the connection settled on: a
device that moves to a network blocking WebSockets fails its reconnects until the budget is spent; the next
`ConnectAsync` falls back. A hand-written client that starts its `HubConnection` itself must call
`StartConnectionAsync(ct)` to get the fallback.

`ConfigureConnectionOptions` runs every time the base builds the connection — for a client that passes its URL to the
base constructor (every generated non-JWT client) that is INSIDE the base constructor, before the derived constructor
body: read constants or statics there, never fields the derived constructor assigns.

## Quality and waiting

- `G9CConnectionQualityMonitor(connection, interval)` probes `G9Ping`: Good < 150 ms, Fair < 400 ms, Poor >= 400 ms or one
  failed probe, Lost after three failures or when not connected; `QualityChanged` fires on a level change only. Keep the
  interval >= 500 ms (the server allows 2 pings/s per connection). A pre-2.9 server makes every probe fail -> `Lost`.
- `connection.WaitUntilConnectedAsync(timeout, ct)` returns at once when connected, else waits for the automatic
  reconnect and throws `TimeoutException`; it never starts the connection. The uploader calls it with `ReconnectGrace`.

## MessagePack on the client

`hubConnectionBuilder.AddG9MessagePackProtocol(shapes)` as the client's `customConfigureBuilder`. Every parameter, return
and stream-item type of the hub and the listener interface needs a PolyType shape (`[GenerateShapeFor<T>]` on one
partial class in the shared assembly); the library's own types are chained in (`CombineShapes`, `LibraryShapes`). A missing
shape fails at the first call that serializes it, not at connect — the test project shows how to assert every exchanged
type has one. A server without the protocol fails the handshake: `The protocol 'messagepack' is not supported.`
`MaximumReceiveMessageSize` counts protocol bytes, so binary arguments get ~33 % more room than over JSON (base64).

## netstandard2.1 (Unity)

The client multi-targets net10.0 and netstandard2.1 (`Microsoft.AspNetCore.SignalR.Client` 8.0.x there). Everything in
this file works on both targets except MessagePack (net10.0 only). Guard API use with the target in mind; a test of a
net10.0-only API is not proof for Unity.

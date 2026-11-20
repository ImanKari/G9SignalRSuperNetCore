# The server: hubs, registration, policies, scaling

## Contents
- Registration and mapping
- Hub bases and sessions
- Policy attributes and the hub filter
- Error codes and log events
- Features beside the hub
- Per-node state and scaling
- Thread-safety contract (keep it)

## Registration and mapping

All helpers live in `G9SignalRSuperNetCore/G9SignalRSuperNetCore.Server/G9SignalRSuperNetCoreServer.cs`.

| Call | Registers |
|---|---|
| `services.AddSignalRSuperNetCoreCore()` | SignalR, the singleton `G9CHubFilter`; idempotent per service collection |
| `AddG9SignalRSuperNetCoreSessionStore<TSession>()` | `IG9SessionStore<TSession>` (in-memory default; swap for a distributed one) |
| `AddSignalRSuperNetCoreJwt(hubPath, parameters, configureAuth)` | JWT bearer for the hub path (token from `?access_token=` on WebSockets) and the authorize throttle (`G9DtJwtAuthOptions`, ON: 60/min, burst 20 per IP) |
| `AddG9SignalRSuperNetCoreFileUpload(opt => …)` | `IG9UploadService` + the hosted partial cleanup (`transfers.md`) |
| `AddG9SignalRSuperNetCoreConnectionIndex()` | `IG9UserConnectionIndex` (online users, abort a user) |
| `AddG9SignalRSuperNetCoreStatefulReconnect(bytes)` | The per-connection replay buffer (`client-dotnet.md`) |
| `AddG9SignalRSuperNetCorePresence()`, `…Groups<THub>()`, `…Handshake()`, `…Backplane()` | Presence tracker, group index, app-level encryption, backplane seam |
| `AddG9SignalRSuperNetCoreMessagePack(shapes)` (`.Server.MessagePack`) | The binary protocol next to JSON |
| `app.AddSignalRSuperNetCoreServerHub<THub,TClient>(route, allowStatefulReconnects)` | Maps an anonymous hub |
| `app.AddSignalRSuperNetCoreJwtHub<THub,TClient>(hubRoute, authRoute, authenticate, …)` | Maps the auth route and the protected hub |

Routes are passed explicitly: reading them from a synthesized hub instance needed dynamic code (removed in 2.0).

## Hub bases and sessions

`G9AHubBase<THub,TClient>`, `G9AHubBaseWithJWTAuth`, `G9AHubBaseWithSession<…,TSession>`,
`G9AHubBaseWithSessionAndJWTAuth` (all in `…Server/Classes/Abstracts/`). A hub declares `RoutePattern()` (and a
`const string Route` the generator picks up). Every G9 hub also has `G9Ping` (rate-limited to 2/s per connection, not
generated into typed clients): a consumer hub must not declare a method of that name (SignalR has no overloads).
`G9ASession.ConnectionCounts` and `LastActivityDateTime` are updated with `Interlocked`; fields a consumer adds to its
session subclass are its own to synchronize.

## Policy attributes and the hub filter

`G9CHubFilter` reads attributes once per method into a cache; a method without G9 attributes costs one dictionary lookup.

| Attribute | On | Refusal |
|---|---|---|
| `[G9AttrRateLimit(perSecond, burst, Scope = Connection/User/Ip)]` | method | `G9_RATE_LIMITED` |
| `[G9AttrConnectionLimit(perUser, perIp)]` | class | `G9_CONNECTION_LIMIT` (before `OnConnectedAsync`; counted per hub type) |
| `[G9AttrConnectionRequired]` | method | `G9_CONNECTION_REQUIRED` |
| `[G9AttrRequireRole]`, `[G9AttrRequireClaim]`, `[G9AttrRequirePermission]` | method or class | `G9_ROLE_REQUIRED`, `G9_CLAIM_REQUIRED`, `G9_PERMISSION_REQUIRED` (needs an `IG9HubPermissionHandler`) |
| `[G9AttrTelemetry(SampleRate)]` | method or class | — (an `ActivitySource` span: connection, user, outcome) |
| `[G9AttrOneWay]`, `[G9AttrExcludeFromClientGeneration]`, `[G9AttrDenyAccess]` | method | generator and auth behaviour |

- Class and method role sets must BOTH pass; within one set any role passes. Every claim and permission is required
  wherever declared. Class attributes apply to `G9Ping` too.
- Slots and shared buckets are recorded at connect and given back exactly once at disconnect (abrupt closes and a
  throwing `OnConnectedAsync` included) without reading the disposed HTTP context. Keep that invariant when touching
  `G9CConnectionCounter`, `G9CKeyRefCounter` or `G9CTokenBucket`; `ConnectionLimitLifetimeTests` and
  `RateLimitLifetimeTests` guard it.
- Token buckets hold state in one 64-bit field updated with `Interlocked.CompareExchange`; slow rates (< 0.5/s) are
  enforced as written.

## Error codes and log events

`…Server/Classes/Errors/G9CErrorCodes.cs`: `G9_RATE_LIMITED`, `G9_CONNECTION_LIMIT`, `G9_CONNECTION_REQUIRED`,
`G9_ROLE_REQUIRED`, `G9_CLAIM_REQUIRED`, `G9_PERMISSION_REQUIRED`, `G9_UPLOAD_TOO_LARGE`, `G9_UPLOAD_HASH_MISMATCH`,
`G9_UPLOAD_UNKNOWN_ID`, `G9_UPLOAD_FAILED`, `G9_UPLOAD_NAME_CONFLICT`, `G9_UPLOAD_METADATA_CONFLICT`,
`G9_UPLOAD_FORBIDDEN`. They are wire values: both clients carry the same strings (`parity.test.ts` reads this file).
Log events: 9100 / 9101 a policy refused a call / a connect (category `…Filters.G9CHubFilter`), 9102 the authorize
throttle (category `G9GetJwtHub`), 9103 a permission is required but no handler is registered. Metrics and traces:
`AddSource("G9SignalRSuperNetCore")` / `AddMeter("G9SignalRSuperNetCore")`.

A hub that catches a service's `InvalidOperationException("G9_…")` must rethrow it as `HubException(message)`: SignalR
shows a client only a `HubException`'s message, so anything else reaches the client as a generic error without its code.

## Features beside the hub

- Groups and presence: `G9CGroupManager<THub>`, `G9CPresenceTracker`, `[G9AttrPresenceTracked]`, `[G9AttrAutoJoinGroup]`.
- Streams: `G9CResilientStream` (bounded producer/consumer; `G9DtStreamOptions` Wait / DropNewest / DropOldest).
- App-level encryption without TLS: `G9CHandshake` (ECDH P-256 + HKDF-SHA-256 + ChaCha20-Poly1305), `G9CSessionSealer`,
  `[G9AttrEncrypted]` — BCL primitives only.
- `IG9DistributedBackplane`: the seam for cross-node coordination; the default is a no-op.

## Per-node state and scaling

Rate-limit buckets, connection-limit counters, the authorize throttle and the connection index are per process. Behind a
load balancer a user's allowance is per node and `AbortUser` reaches only that node's connections; say so whenever a
consumer asks for a global limit. Scale-out (Redis backplane or Azure SignalR Service, sticky sessions, Kestrel limits,
OS limits): `hosting.md`.

## Thread-safety contract (keep it)

The README's "Thread safety contract" section is a promise to consumers: linearizable session counters, tear-free
`LastActivityDateTime`, reference-equality-safe session removal, lock-free reads of the JWT route registry, wait-free
uncontended token buckets, reference-counted counter cells, upload writes serialized per `uploadId`, a shareable reconnect
policy. A change that weakens any of them is a breaking change.

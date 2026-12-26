# Changelog

Every release of the G9SignalRSuperNetCore family: the four NuGet packages and the two npm packages share one
version. Upgrading from one line to the next: the [migration guide](README.md#migration-guide).


## 2.13.2 — the npm packages accept `@microsoft/signalr` 11

- **The peer range of `@microsoft/signalr` is `^10.0.0 || ^11.0.0`** (`@g9tm/signalr-supernetcore-client`, `@g9tm/signalr-supernetcore-lynx`):
  installing SignalR 11 next to them was a peer conflict. No code change; every other package changes only its version. An app on
  SignalR 10 changes nothing. Tested with 10.0.11 and 11.0.0 against an ASP.NET Core 10 server.
- Move `@microsoft/signalr-protocol-msgpack` to the same major as `@microsoft/signalr`, and leave `@msgpack/msgpack` on 2.x, the version
  that protocol package itself asks for (`^2.7.0`).

## 2.13.1 — the iOS pod accepts Lynx 4.3

- **`g9tm-signalr-lynx.podspec` accepts Lynx `>= 4.2.0-dev, < 4.4`** (`@g9tm/signalr-supernetcore-lynx`): `pod install` refused Lynx 4.3.0.
  The module's only Lynx header, `LynxModule.h`, is the same file in 4.2.0 and 4.3.0. No code change; every other package changes only
  its version.

## 2.13.0 — a sync the user asks for connects now; Lynx 4.2; a network gate for tests

- **Lynx 4.2.0 on both hosts** (Android 4.1.0 → 4.2.0 with PrimJS 4.2.1, iOS 4.0.3 → 4.2.0 from the lynx-family Specs repository);
  the iOS podspec accepts the whole 4.2 line, `-dev` builds included.
- **A network gate for tests** (`@g9tm/signalr-supernetcore-lynx`): a hub connection can be taken offline or dropped through the
  real reconnect path, so an app's tests can cut the network in the middle of a send.

- **`start()` while the client waits out its retry delay tries again at once** (`@g9tm/signalr-supernetcore-client`). Also when a connection that was up DROPPED and SignalR's own automatic reconnect is waiting out its delay: `start()` stops that wait and the restart loop connects at once (an attempt already in flight is left alone). Measured on an Android tablet after a Wi-Fi cut: connecting 10–13 s → 1.2 s, the same as with the network steady.
  A caller who asks for the connection now (a sync the user started, the network back) used to wait for a back-off that
  earlier failures had grown: on an Android emulator the first sync after the network returned spent 20.9 s connecting,
  12 s with this change (the rest is the emulator's own network coming back). The .NET client has no retry loop of its
  own (`StartAsync` always tries at once), so it does not change. Also: the iOS podspec accepts Lynx `>= 4.2.0-dev, < 4.3`.

## 2.12.0 — Lynx: long polling when the server has no WebSockets; the URL shim replaces Lynx's incomplete URL

Two changes in the TypeScript side, found syncing a Lynx app against an IIS host without the WebSocket
feature. The .NET packages change only their version: their client already takes combined transports
(`HttpConnectionOptions.Transports`).

- **`longPollingFallback`** (`@g9tm/signalr-supernetcore-lynx`, `lynxClientOptions` / `createLynxClient`): with the native
  module, negotiate `WebSockets | LongPolling` — the native WebSocket when the server offers it and it opens, else HTTP
  long polling over Lynx's `fetch`. Choice `native-websocket-or-long-polling`. Off by default (WebSockets straight, no
  negotiation). In `@g9tm/signalr-supernetcore-client` the new transport value is `'websockets-or-longpolling'`
  (never Server-Sent Events, which is text-only and cannot carry MessagePack).
- **`installUrlShim` probes instead of checking presence.** Android Lynx 4.1's background thread HAS a global `URL`
  with no usable `pathname`, so every NEGOTIATED connection failed on a device with "cannot read property 'endsWith' of
  undefined" (also `skipNegotiation: false`). The shim now replaces a `URL` / `URLSearchParams` that cannot do
  negotiate's work, as a pair (SignalR copies `url.searchParams` into a new `URLSearchParams`; mixing the two produced
  `?_pairs=`), and `G9UrlSearchParams` is iterable.

Proven: the interop suite against the real .NET sample hub (now 10 paths, incl. a negotiate answer without WebSockets),
and on the Android emulator through a proxy that strips WebSockets from negotiate and refuses upgrades — the sample hub
over JSON and MessagePack, and a G9SyncData site of 449,856 rows (32 MB) synced over long polling with Lynx's own `fetch`.

## 2.11.0 — Android host hook for the Lynx WebSocket; a throwing listener is logged, not re-thrown

A security update of the .NET client's dependency, and two changes in `@g9tm/signalr-supernetcore-lynx` found running a
Lynx app against a development server. The server packages and the TypeScript client change only their version.

- **`Microsoft.AspNetCore.SignalR.Client` 10.0.8 → 10.0.13 (net10.0) and 8.0.11 → 8.0.32 (netstandard2.1)** in
  `G9SignalRSuperNetCore.Client` (and so `.Client.MessagePack`): the versions before them pull a
  `Microsoft.AspNetCore.SignalR.Common` with a high-severity advisory (CVE-2026-70159, GHSA-334f-vvp4-7g6p), which
  every consumer saw as NuGet audit warning NU1903. No API change.
- **A throwing WebSocket listener is logged, not re-thrown** (`src/webSocket.ts`). SignalR throws from its own
  message handler on a handshake error it has already handled (the start promise rejects); the re-throw became a Lynx
  runtime error (code 201) — crash-report noise for every transient handshake failure. The socket keeps running either way.
- **Android host hook: the app's OkHttpClient for the WebSocket.**


`@g9tm/signalr-supernetcore-lynx` (Android): `G9SignalRLynxModule.useHttpClient { client }` lets the host app hand its own
`OkHttpClient` (read lazily, at the first `wsOpen`) to the module's WebSockets — its TLS policy (e.g. a debug build that trusts its dev server's self-signed
certificate for that host only), proxy, interceptors and connection pool. The sockets keep their WebSocket timeouts
(read 0, ping 0, connect 20 s, write 30 s; `G9SocketCore.webSocketClient(base)`). Call it from `Application.onCreate`
before any page opens a socket; without it nothing changes. Host-side Kotlin only: the JS contract
(`types/g9-signalr-lynx-module.d.ts`) is unchanged. iOS has no equivalent yet (a documented difference: the iOS module
uses `NSURLSession`'s default trust). Tests: `G9SocketCoreTest` (the derived client keeps the host's policy; `wss://` to
a self-signed server fails with the default client and opens through a trusting host client).

## 2.10.1 — The iOS Lynx module builds in a host app

A packaging fix for `@g9tm/signalr-supernetcore-lynx` on iOS; nothing else changed. The .NET packages and the TypeScript
client are 2.10.0 with a new version number (one version for the whole repository).

- **The pod keeps its header folders** (`header_mappings_dir = 'src'`). `G9SignalRLynxModule.h` imports
  `generated/G9SignalRLynxModuleSpec.h`; CocoaPods flattened the public headers, so a host app that imported the module
  failed with "file not found". Found by building a real iOS host on macOS (Xcode 26.6, Lynx 4.0.3 from CocoaPods trunk):
  with the fix the module compiles inside the host and registers on its `LynxConfig`.
- **`npm run test:ios-core` runs on macOS** with Apple clang against the real Foundation (14/14), as well as under GNUstep
  in WSL.

: the TypeScript client on Lynx, a native WebSocket and files, npm under @g9tm

The .NET packages are unchanged; this release is about the TypeScript side, which now also runs on
[Lynx](https://lynxjs.org) (ReactLynx apps on Android, iOS, Windows and macOS), and about one version for everything.

**Added — the client runs on Lynx's background thread.** Lynx's JavaScript runtime has no `Blob`, `TextEncoder`,
`btoa`/`atob`, `URL` or `crypto`, no `BigInt` you can rely on, and its release builds have **no WebSocket** (the
devtool's `LynxWebSocketModule` is debug-only and text-only). The client no longer needs any of them: base64 and UTF-8
are built in, uploads read any `G9ByteSource`, `downloadBytes()` needs no Blob, and `G9ClientOptions` takes a
`webSocket` constructor, `skipNegotiation`, `eventSource`, `httpClient` and `httpTimeoutMs`. Every suite also runs in a
Lynx-shaped sandbox (no `BigInt`, `Intl`, `TextEncoder`, `URL`, `Blob`, `WebSocket`; timers only as bundle-scope
identifiers) so a dependency on a missing API fails in CI, not on a device.

**Added — `@g9tm/signalr-supernetcore-lynx`, the Lynx platform layer.** A native module (`G9SignalRLynxModule`,
linked by Lynx Autolink) gives Lynx a **binary** WebSocket — OkHttp on Android, `NSURLSessionWebSocketTask` on iOS, Node's
WebSocket through a Lynxtron preload on Windows/macOS — so the MessagePack protocol works, plus the file access the
transfers need. `createLynxClient(options)` picks everything: the native WebSocket straight to the hub (no negotiate
request), the platform's WebSocket on Lynx for Web, or long polling over Lynx's `fetch` when there is no WebSocket at all
(with a `URL` shim for negotiation).

```ts
import { createLynxClient, lynxFileSystem } from '@g9tm/signalr-supernetcore-lynx';
import { G9FileUploader } from '@g9tm/signalr-supernetcore-client';
import { MessagePackHubProtocol } from '@microsoft/signalr-protocol-msgpack';

const client = createLynxClient({ url: 'https://host/chat', protocol: new MessagePackHubProtocol(), accessTokenFactory });
await client.start();
const result = await new G9FileUploader(client).uploadFile(photoPath, { fileSystem: lynxFileSystem() });
```

**Added — file transfers by path, exactly like .NET.** `G9FileUploader.uploadFile(path, { fileSystem })` computes the
.NET upload id (`SHA-256(lower(fullPath)|length|lastWriteTicks)`) and `G9FileDownloader.downloadToFile(name, path,
{ fileSystem })` is the twin of `DownloadAsync`: a `.partial` file that survives cancellation and restarts, SHA-256
verification, an atomic rename, a result object. File systems: `nodeFileSystem` (`@g9tm/signalr-supernetcore-client/node`)
and `lynxFileSystem()`. Two former "deliberate differences" of the TypeScript twin are gone.

**Changed — npm scope `@g9tm`, one version.** The TypeScript twin is now `@g9tm/signalr-supernetcore-client` (it was
`@g9/signalr-supernetcore-client`, never published). Both npm packages carry the NuGet version (2.11.0);
`js/scripts/check-versions.mjs` fails the build when any of the version places drift. The release pipeline publishes them
to npm when the `NpmToken` secret is set.

**Verified.** 149 TypeScript unit tests (Node: 130 client, 19 Lynx package), the client and the Lynx package end to end
in the Lynx-shaped sandbox, and
**interop with the real ASP.NET Core sample server** from that sandbox over every path: JSON and MessagePack × {native
WebSocket, native WebSocket after negotiation, long polling} — invocations, both stream directions, `G9Ping`, and files
through `G9CUploadService`. The Android core (OkHttp socket, files) runs on the JVM (8 tests) and the module compiles
against the published Lynx 4.1.0 classes with `lynx-processor` generating its Autolink provider; the iOS file core runs
under GNUstep (14 checks). G9SyncData 1.2's TypeScript client runs its whole sync over this transport against the real G9SyncData server, in Node,
in the Lynx-shaped sandbox, and on a real Lynx runtime (PrimJS on an Android emulator, this native module as packed —
binary and text frames). What only a device can prove is listed in
[`js/packages/lynx/Native-Validation-Pending.md`](https://github.com/ImanKari/G9SignalRSuperNetCore/blob/main/js/packages/lynx/Native-Validation-Pending.md).

## 2.9 — Scoped rate limits, auth-route throttle, upload ownership, permissions, connection index and quality

Fifteen items: six fixes and nine additions. Everything is additive: existing code compiles and binds to the same overloads, and the new features are opt-in. **One new default changes behaviour: the JWT authorize route is now throttled per IP address** (60 calls a minute, burst 20). A few other changes are visible without opting in: abandoned upload partials are now deleted (after 24 h), slow rate limits refill at the declared rate, connection limits are counted per hub, role/claim/telemetry attributes on a hub class now apply, and the .NET uploader waits for a reconnect instead of failing. [2.8 → 2.9](#28--29) lists each of these. **Source change:** none, unless a hub already declares a method named `G9Ping`.

**Fixed — no trim warning in the hub filter (IL2070).** 2.7's stream-aware telemetry decided whether a method streamed by calling `GetInterfaces()` on the runtime type of its result. The trimmer cannot see through that, so the Release build of the server carried an IL2070 warning. The filter now decides once per method, from the *declared* return type: `IAsyncEnumerable<T>` or `ChannelReader<T>`, bare or wrapped in `Task<>` / `ValueTask<>`. It uses only generic-definition checks, which need no annotations. The telemetry tags are unchanged (`g9.stream`, `g9.outcome=stream_started`), `ChannelReader<T>` methods are now recognised too, and the Release build of all nine projects is warning-free again.

**Fixed — class-level role, claim and telemetry attributes apply.** `[G9AttrRequireRole]`, `[G9AttrRequireClaim]` and `[G9AttrTelemetry]` compile on a hub class, but the filter read them from the method alone, so a class-level role check protected nothing. The filter now reads them from the class (and its bases) too: every class-level claim is required, a class-level role set is a gate of its own that must pass in addition to the method's roles (a broader method role never widens the class), and a class-level `[G9AttrTelemetry]` traces every method (its `Name` becomes a prefix; a method's own attribute wins).

**Fixed — connection limits never leak slots.** `[G9AttrConnectionLimit]` counted a connection at connect and, at
disconnect, read the remote IP again from the HTTP context. After an abrupt close that context is already disposed:
the read threw `ObjectDisposedException`, neither counter was decremented, and the hub's own `OnDisconnectedAsync`
was skipped. Every such drop leaked a slot until the user or address got `G9_CONNECTION_LIMIT` for good. The filter now
records exactly which counters a connection took and gives them back exactly once, without touching the HTTP context;
a connection the hub refuses (its `OnConnectedAsync` throws) gives its slots back too, and a failure in the library's
disconnect bookkeeping is logged but never skips the hub's own handler.

**Fixed — each hub counts its own connections.** The per-user and per-IP counters were shared by all hubs of the
process, so connections to one hub used up another hub's limits (a member with a few tabs of the main hub could not
enter a meeting hub declared with `perUser: 10`). Counters are now keyed by hub type.

**Fixed — .NET uploader waits for the connection like the TypeScript twin.** `G9CFileUploader` starts (or resumes) an
upload only once the connection is up again, within `ReconnectGrace`, instead of failing while it reconnects.

**Fixed — slow rate limits refill at the rate you asked for.** The token bucket stored its refill rate as a whole number of fixed-point units per millisecond, with a floor of one. So anything below about 0.5 calls a second (`perSecond: 0.1`, or any per-minute limit) refilled at roughly one call a second. It also read its clock from system boot and compared 32-bit millisecond stamps without wrap-around, so on a machine that had been up for more than 49.7 days the limiter stopped limiting. The rate is now kept as a fraction, and only the time actually converted into tokens is consumed. The clock is process-relative and compared with wrap-around arithmetic.

**Added — rate-limit scopes.** A per-connection limit can be multiplied by opening more connections. `Scope` shares one bucket between every connection of a user, or of an IP address:

```csharp
// 5 invites back to back, then one a second — per USER, however many tabs and devices they have open
[G9AttrRateLimit(perSecond: 1, burst: 5, Scope = G9ERateLimitScope.User)]
public Task SendInvite(string email) => …;

// per remote IP address (configure forwarded headers behind a proxy)
[G9AttrRateLimit(perSecond: 0.2, burst: 3, Scope = G9ERateLimitScope.Ip)]
public Task RequestPasswordReset(string email) => …;
```

- `Connection` (the default) keeps the 2.8 behaviour. `User` keys the bucket by `Context.UserIdentifier` and `Ip` by the remote address. A connection without one falls back to its own per-connection bucket.
- Buckets are still per method name, and a user or IP bucket is not per hub: two hubs with a user-scoped method of the same name share one bucket, with the limits of whichever call created it. Give such methods distinct names if they need separate allowances.
- A shared bucket lives exactly as long as the connections that share it. The filter counts live connections per user and per address and frees the bucket when the **last** of them disconnects; the idle sweep remains the fallback. The tests check both halves: a user's second connection is refused once the first has spent the allowance, one of two connections leaving does not reset it, and a new connection after both have left starts full.

**Added — the JWT authorize route is throttled per IP (on by default).** Clients could call `G9GetJwtHub.Authorize`, the route that checks credentials and issues tokens, as fast as they liked, which made it a password-guessing endpoint. Every call is now charged to the caller's IP address first. A caller over the allowance gets `IsAccepted = false` with `RejectionReason = "G9_RATE_LIMITED"`, your `authenticate` delegate is not called, and a warning is logged (event id 9102). The defaults are 60 calls a minute with a burst of 20 per address. Change or disable them with the new overload:

```csharp
builder.Services.AddSignalRSuperNetCoreJwt(ChatHub.HubRoute, ChatHub.TokenValidationParameters,
    configureAuth: auth =>
    {
        auth.AuthorizePerMinutePerIp = 30;
        auth.AuthorizeBurstPerIp     = 10;
        // auth.ThrottleEnabled      = false;   // turn it off
    });
```

On the client, `AuthorizeAsync` returns that result like any other rejection:

```csharp
var result = await client.AuthorizeAsync(credentials);
if (!result.IsAccepted && result.RejectionReason == "G9_RATE_LIMITED")
    ShowToast("Too many sign-in attempts. Try again in a minute.");
```

Calls with no known remote address (a non-TCP transport) are not throttled. Behind a reverse proxy, enable the forwarded-headers middleware; otherwise every client is throttled as the proxy.

**Added — upload ownership: per-user namespaces, randomized committed names, an authorization hook, and a cleanup that actually runs.** Until now the upload service knew nothing about *who* was uploading. In 2.9 the hub can tell it, and the host decides what that owner may do:

```csharp
builder.Services.AddG9SignalRSuperNetCoreFileUpload(opt =>
{
    opt.RootDirectory           = Path.Combine(builder.Environment.ContentRootPath, "uploads");
    opt.PerUserNamespace        = true;                     // partials are kept apart per owner
    opt.RandomizeCommittedNames = true;                     // commit as {guid}{.ext}, never the client's name
    opt.CleanupInterval         = TimeSpan.FromMinutes(10); // the default; null turns the sweep off
    opt.Authorize = async (ctx, ct) => ctx.Operation switch
    {
        G9EUploadOperation.Begin  => ctx.OwnerId is not null && await quotas.HasRoomAsync(ctx.OwnerId, ctx.TotalBytes, ct),
        G9EUploadOperation.Append => ctx.OwnerId is not null,
        G9EUploadOperation.BeginDownload or G9EUploadOperation.Download
                                  => ctx.OwnerId is not null && await files.CanReadAsync(ctx.OwnerId, ctx.FileName, ct),
        _ => false
    };
});
```

```csharp
// In the hub (Uploads is the IG9UploadService, injected): pass the owner. The old overloads still exist and mean ownerId: null.
public Task<G9DtBeginUploadResult> BeginUpload(string uploadId, string fileName, long totalBytes, int chunkSize, string sha256) =>
    Uploads.BeginAsync(Context.UserIdentifier, uploadId, fileName, totalBytes, chunkSize, sha256, Context.ConnectionAborted).AsTask();

public Task<G9DtUploadResult> UploadChunks(string uploadId, IAsyncEnumerable<byte[]> chunks) =>
    Uploads.AppendChunksAsync(Context.UserIdentifier, uploadId, chunks, onProgress: null, Context.ConnectionAborted).AsTask();
```

- **`PerUserNamespace`.** With an owner, a partial and its metadata are stored as `{owner}-{hash}__{uploadId}`. `{owner}` is the owner id with every character outside `[A-Za-z0-9-]` replaced by `-`, cut to 32 characters, and `{hash}` is 16 hex characters of the SHA-256 of the exact owner id. Two users can never resume, append to or collide with each other's uploads, even when their clients pick the same upload id. The hash is what separates owners such as `a.b` and `a-b`, which reduce to the same readable part. Uploads without an owner share one anonymous namespace.
- **`RandomizeCommittedNames`.** The committed file is named `{32 hex}{extension}`, where the extension is the declared one lower-cased, reduced to `[a-z0-9.]` and cut to 16 characters. The client's file name never touches the disk; it stays in the upload metadata. Because a name no longer identifies content, `BeginAsync` skips its "already committed under this name" shortcut.
- **`StoredFileName`.** A new property on `G9DtUploadResult` and `G9DtBeginUploadResult`, in the server DTOs and in their client twins. The member name is the same on both sides, so the wire stays compatible and a 2.8 client simply ignores it. It holds the committed name relative to `RootDirectory`, which is what you store and later pass to `BeginDownloadAsync`. It is set on every completed upload, randomized or not.
- **`Authorize`.** Called before every operation with a `G9DtUploadAuthorizationContext(Operation, OwnerId, UploadId, FileName, TotalBytes)`. On append, `TotalBytes` comes from the upload's metadata. On downloads it is the file size and `UploadId` is empty. A refusal is `G9_UPLOAD_FORBIDDEN`: `BeginAsync`, `BeginDownloadAsync` and `StreamFileAsync` throw `InvalidOperationException` with that message, and `AppendChunksAsync` returns a `Failed` result with that `ErrorCode`. SignalR passes only a `HubException`'s message on to the client. To let clients see this code (and the other `G9_UPLOAD_*` codes that `BeginAsync` throws), rethrow it in the hub method: `catch (InvalidOperationException e) when (e.Message.StartsWith("G9_", StringComparison.Ordinal)) { throw new HubException(e.Message); }`.
- **Owner-aware overloads on `IG9UploadService`.** `BeginAsync(ownerId, …)` and `AppendChunksAsync(ownerId, …)`, plus `BeginDownloadAsync(ownerId, …)` and `StreamFileAsync(ownerId, …)` so the hook sees who is downloading. The new overloads have default implementations that call the old ones and ignore the owner, so a custom `IG9UploadService` keeps compiling.
- **The cleanup runs.** `CleanupExpiredPartials()` existed, but nothing called it, so abandoned partials stayed on disk for ever. `AddG9SignalRSuperNetCoreFileUpload` now registers the hosted `G9CUploadCleanupService`, which calls it every `CleanupInterval`. The sweep also treats a partial's `.bin` and `.meta` as one unit now. It judges them by the latest write to either file and deletes them together (the `.meta` only once the `.bin` is gone), and it skips an upload that is writing at that moment. Before, each file was judged alone, so a slow upload could lose its metadata while its `.bin` was still growing.

On a multi-user server, turn on both `PerUserNamespace` and `RandomizeCommittedNames`. The namespace separates uploads in flight; random names stop committed files from being found, or refused, by name.

**Added — `[G9AttrRequirePermission]`: application permissions, decided by your code.** Roles and claims come from the token, but many permissions live in a database. The new attribute names a permission and hands the decision to an `IG9HubPermissionHandler` that you register:

```csharp
[G9AttrRequirePermission("chat.use")]                  // class level: every method needs it
public class ChatHub : G9AHubBase<ChatHub, IChatClient>
{
    [G9AttrRequirePermission("rooms.moderate")]        // method level: needed IN ADDITION
    public Task Kick(string room, string user) => …;
}

public sealed class DbPermissionHandler(AppDb db) : IG9HubPermissionHandler
{
    public async ValueTask<bool> IsAllowedAsync(HubInvocationContext context, string permission) =>
        context.Context.UserIdentifier is { } user && await db.HasPermissionAsync(user, permission);
}

builder.Services.AddScoped<IG9HubPermissionHandler, DbPermissionHandler>();
```

- The attribute stacks on methods and classes. Every permission on the method **and** on its hub class must be granted. It is checked after roles and claims and before the rate limit, so a refused call does not use up an allowance.
- A class-level permission covers inherited hub methods too, including the built-in `G9Ping`, so a client needs it for the connection quality monitor to measure anything.
- The handler is resolved per invocation from the invocation's scope, so it can be a scoped service.
- A refusal is `HubException("G9_PERMISSION_REQUIRED")`, counted in `g9.signalr.authorization_rejections` and logged as event 9100. A method that requires a permission while **no** handler is registered is refused too (fail closed), with a warning (event 9103) that names the missing registration.

**Added — `IG9UserConnectionIndex`: who is online, and a way to end a user's sessions.** Opt in with `builder.Services.AddG9SignalRSuperNetCoreConnectionIndex()`. The hub filter keeps it current for every hub.

```csharp
public sealed class AccountService(IG9UserConnectionIndex connections)
{
    public int SignOutEverywhere(string userId) => connections.AbortUser(userId);   // e.g. after a password change

    public bool IsOnline(string userId) => connections.IsOnline(userId);
}
```

It offers `GetConnections(userId)`, `Count(userId)`, `IsOnline(userId)`, `OnlineUsers()`, `AbortUser(userId)` (which returns how many connections it aborted) and `AbortConnection(connectionId)`. It holds each connection's `HubCallerContext`, so aborting works from anywhere, such as an admin endpoint or a background job. An aborted connection leaves the index once SignalR has processed its disconnect, shortly after the call. A connection is added before the hub's own `OnConnectedAsync` and removed before its `OnDisconnectedAsync`. Inside those methods, `Count(user) == 1` therefore means "first connection" and `!IsOnline(user)` means "last one gone". The index counts a user's connections to all hubs together. Connections without a user identifier are not indexed under any user; only `AbortConnection` reaches them. The index is lock-free and per process.

**Added — `G9Ping` and `G9CConnectionQualityMonitor`.** Every hub that derives from the G9 bases now has `G9Ping(long) => long`, an echo for measuring round trips. It is rate-limited to 2 calls a second (burst 5) per connection and left out of generated typed clients. On the client, the monitor calls it at an interval and classifies the result:

```csharp
await using var quality = new G9CConnectionQualityMonitor(client.Connection);   // every 5 s by default
quality.QualityChanged += q => Dispatcher.Post(() =>
    StatusDot.Fill = q.Level switch
    {
        G9EConnectionQualityLevel.Good => Brushes.Green,     // < 150 ms
        G9EConnectionQualityLevel.Fair => Brushes.Orange,    // < 400 ms
        G9EConnectionQualityLevel.Poor => Brushes.Red,       // ≥ 400 ms, or one failed probe
        _                              => Brushes.Gray       // Lost: 3 failed probes in a row, or not connected
    });
quality.Start();
```

`Current` holds the latest `G9DtConnectionQuality(RttMs, Level, MeasuredUtc)`; `RttMs` is `-1` when there is no measurement. `QualityChanged` fires only when the level changes. A `Reconnecting` or `Closed` event is reported as `Lost` at once, and `Reconnected` triggers a probe straight away. The monitor is available on net10.0 and on netstandard2.1 (Unity). Keep the interval at 500 ms or more because of the server's rate limit.

**Added — `HubConnection.WaitUntilConnectedAsync(timeout)`.** It returns at once when the connection is `Connected`. Otherwise it waits for a reconnect (the `Reconnected` event, or a state poll at most every 100 ms) and throws `TimeoutException` when the time is up. Use it before sending after a network change, instead of failing the call while the automatic reconnect is still running:

```csharp
await client.Connection.WaitUntilConnectedAsync(TimeSpan.FromSeconds(10), ct);
await client.Server.SendMessage(user, text);
```

**Added — telemetry sampling.** `[G9AttrTelemetry(SampleRate = 0.05)]` traces 5% of a hot method's calls instead of all of them. The rate runs from 0 to 1 (default 1), and the decision is a uniform random draw per call. Metrics are not sampled.

**Added — the TypeScript twin is part of the contract.** A TypeScript client with the same features, `@g9/signalr-supernetcore-client` 2.9.0, lives in [`js/`](https://github.com/ImanKari/G9SignalRSuperNetCore/tree/main/js) of this repository and is written separately. From 2.9, every change to the public surface of the .NET client must land in the TypeScript package in the same change, and the other way round. The release pipeline type-checks, tests and builds it before any NuGet package is pushed. See [TypeScript client (parity rule)](README.md#typescript-client-parity-rule) for how to install it.

## 2.8 — Stateful reconnect and WebSockets-first (opt-in), thread-safe reconnect jitter, tagged releases

Five items: one fix, one dependency alignment, two features and one release-process change. Both features are opt-in and **off by default**: a client and a server that turn nothing on build, connect and reconnect exactly as they did in 2.7.0 (a test pins that down — one negotiate request, WebSockets, the same two lifecycle events). **Source change:** none.

**Fixed — the reconnect jitter is thread-safe.** `G9CClientReconnectPolicy` drew its ±15% jitter from one `new Random()` captured in a closure. `System.Random` is not thread-safe, and one policy instance may serve several connections, each asking for its next delay from its own reconnect loop. Shared like that, a `Random` hands racing callers the same samples, and its state can be corrupted so that it returns 0 from then on (the well-known failure of the older generator, which netstandard2.1 runtimes still use). A jitter sample that is always 0 means every client retries at exactly 85% of the nominal delay, in step, which is the thundering herd the jitter exists to prevent. The policy now draws from `Random.Shared` on net10.0 and from a `Random` behind a lock on netstandard2.1. The new test asks one policy for 200,000 delays from each of 2 × cores threads: against the 2.7.0 policy a thread saw as few as 640 distinct delays in its last 1,000, now 999 or 1,000, all inside the band.

**Changed — `Microsoft.Extensions.Http.Resilience` 9.10.0 → 10.0.0** (net10.0 build of the client; the netstandard2.1 build never referenced it). It was the one 9.x reference among 10.x packages. It cannot simply go: the public `G9CHttpResilience` is built on it (`ResilienceHandler`, and Polly's `ResiliencePipeline<T>` in its signatures), so removing it, or moving that class to a package of its own, breaks callers and belongs in a major version. 10.0.0 is the *floor* of the 10.x line on purpose. A package dependency is a minimum, its own `Microsoft.Extensions.*` needs (10.0.0) stay below what `Microsoft.AspNetCore.SignalR.Client` 10.0.8 already brings, and an app that references a newer one wins.

**Added — stateful reconnect, opt-in on both sides.** ASP.NET Core 8 taught SignalR to *resume* a connection after a short network break instead of replacing it: both sides buffer what they sent, the client reconnects the transport under the same connection id, and each side replays what the other missed. Nothing is lost and the hub sees no disconnect. The library now exposes it on both ends, on net10.0 **and** netstandard2.1 (`WithStatefulReconnect()` exists in SignalR.Client 8.0.11 too):

```csharp
// Server — allow it on the endpoint; the overload without the flag leaves it off
app.AddSignalRSuperNetCoreServerHub<ChatHub, IChatClient>(ChatHub.Route, allowStatefulReconnects: true);
// (AddSignalRSuperNetCoreJwtHub has the same parameter; it applies to the protected hub, not the auth route)

// Optional: the server's replay buffer PER CONNECTION, in bytes (SignalR's default is 100,000)
builder.Services.AddG9SignalRSuperNetCoreStatefulReconnect(bufferSizeBytes: 256 * 1024);

// Client — ask for it (a generated client is partial, so this goes in your part of it)
public partial class ChatHubClient
{
    protected override void ConfigureConnectionOptions(G9DtClientConnectionOptions options) =>
        options.UseStatefulReconnect = true;
}
```

It happens only when both sides opted in; otherwise the connection is an ordinary one. The tests cut the TCP connections underneath a live client, over JSON and over MessagePack. With the option, a call issued into the break is answered, the connection id is the same on both sides afterwards, and the client reports no `Reconnecting` / `Reconnected` / `Disconnected` at all. Without it, the same cut gives `Reconnecting` → `Reconnected` and a new connection id. One thing found on the way: SignalR seeds a hub's own `HubOptions<THub>` from the global `HubOptions` member by member and leaves `StatefulReconnectBufferSize` out, so a hub with per-hub options (`AddG9SignalRSuperNetCoreGroups<THub>` creates them) would silently keep the default. `AddG9SignalRSuperNetCoreStatefulReconnect` carries the value over; a hub that was given a size of its own keeps it. See [Stateful reconnect (opt-in)](README.md#stateful-reconnect-opt-in).

**Added — WebSockets first, with a fallback to negotiation.** `options.WebSocketsFirst = true` connects straight over WebSockets without the negotiate request — one round trip less, and no sticky sessions needed behind a load balancer. Skipping negotiation is normally all-or-nothing: where WebSockets are blocked, the connect just fails. Here, a failed first attempt is answered by one more attempt, in the same `ConnectAsync`, with ordinary negotiation over every transport; `StateChanged` reports it as the new `G9EConnectionPhase.TransportFallback` with the first failure as detail.

- **It does not rebuild the connection.** SignalR copies its `HttpConnectionOptions` every time it opens a transport, so the fallback switches `SkipNegotiation` / `Transports` on the options the connection already reads. `client.Connection` stays the same instance: handlers registered on it with `On<T>()`, its timeouts, and a `G9CFileUploader` holding it all survive. A test asserts exactly that.
- **Not every failure falls back.** A 401 / 403 does not — the second attempt would present the same credentials (the test counts the requests: one, and no negotiate). Neither does a refusal by the hub itself (a `HubException` from the handshake: the transport worked), a cancellation by the caller, or a connection that is disposed or already being started.
- If the second attempt fails too, its exception is the one thrown — the same one a client without the option throws.
- Stateful reconnect is agreed during negotiation, so a connection that skips negotiation does not get it (a test documents that). With both options on, stateful reconnect wins and the client negotiates.

See [WebSockets first, with a safe fallback (opt-in)](README.md#websockets-first-with-a-safe-fallback-opt-in) for what it does *not* cover (SignalR's own automatic-reconnect loop).

**Added — releases are tagged.** Neither the repository nor the mirror carried a single tag, so there was no way to get from a package version back to its commit. After the tests and all four package pushes have succeeded, and only on `main`, the pipeline now creates the annotated tag `v<version>` on the released commit and pushes it; the GitHub sync then carries the tags to the mirror. An existing tag is never moved, and a tagging problem is a warning, never a failed release — the packages are already public by then. The build service identity needs one permission for it; see [Releases](README.md#releases).

## 2.7 — Awaited calls really wait, and four correctness fixes from an external review

An independent review of the library (and of G9SyncData, which sits on it) found five issues. All five are fixed here. One of them changes behaviour you may be relying on — read the first item.

**Changed — `await` on a no-result method now waits for the server.** A generated method returning `Task` or `ValueTask` was emitted as [`SendCoreAsync`](https://learn.microsoft.com/en-us/dotnet/api/microsoft.aspnetcore.signalr.client.hubconnection.sendcoreasync?view=aspnetcore-10.0), which completes when the message has been written to the connection. Awaiting it therefore returned *before* the server had run the method, and an exception thrown there could not be observed through that task at all — while a method returning `Task<T>` was an acknowledged invocation, so two calls that look the same in your code behaved differently.

From 2.7.0 a no-result method is an acknowledged invocation: `await client.Server.SaveAsync(row)` returns when the server is done, and a server-side failure surfaces as a `HubException` at the caller.

```csharp
// Keep the old fire-and-forget behaviour where you actually want it:
[G9AttrOneWay]
public Task Heartbeat(long ticks) => …;
```

**Source change:** none. **Behaviour change:** calls that used to return immediately now wait for the server. Add `[G9AttrOneWay]` to any hub method where that wait is not wanted (telemetry pings, presence beacons) and regenerate. If you use the MessagePack protocol, no action is needed — the library's shape providers now cover the result type an acknowledged no-result call binds.

**Fixed — rate-limit buckets are released when the connection ends.** `[G9AttrRateLimit]` allocated a token bucket per `(connection, method)` in a singleton dictionary and never removed it. `OnDisconnectedAsync` cleaned up every other per-connection structure but not this one, so on a server with mobile clients — where every tunnel change is a new connection — the dictionary grew for the life of the process. Buckets are now held per connection and dropped in one lookup when it disconnects, with an idle sweep as a fallback for a disconnect that never arrives. `G9CHubFilter.TrackedRateLimitConnections` exposes the live count for a health check.

**Added — `G9CResilientStream.Run` owns the producer.** `Create<T>` hands back a writer/reader pair and leaves the lifetime to you, which has two sharp edges: a producer that keeps writing after the consumer walked away blocks for ever on a `Wait` channel, and a producer that throws but only disposes its writer ends the stream as though it had succeeded — the consumer sees a short stream and no error.

```csharp
public IAsyncEnumerable<Row> Rows(CancellationToken ct) =>
    G9CResilientStream.Run<Row>(async (writer, token) =>
    {
        await foreach (var row in _db.ReadAsync(token))
            await writer.WriteAsync(row, token);   // throw here and the CONSUMER sees it
    }, new G9DtStreamOptions { Capacity = 256 }, ct);
```

`Run` links cancellation to the consumer, so abandoning the stream releases a blocked producer; awaits the producer before returning; and completes the channel *with* the producer's exception. `Create<T>` is unchanged for callers that need the pair. Note that `Capacity` counts items, not bytes.

**Added — stream-aware telemetry.** `[G9AttrTelemetry]` on a streaming method could only time the invocation: the method returns as soon as its iterator exists, long before the first item, so the span described creating the iterator. The filter now says so (`g9.stream`, `g9.outcome=stream_started`) instead of implying it measured the stream, and `G9CStreamTelemetry.Track<T>(stream, name, ct)` measures the enumeration where the item type is known — time to first item, item count, full duration, and how it ended:

```csharp
[G9AttrTelemetry("ChatHub.Subscribe")]
public IAsyncEnumerable<Message> Subscribe(CancellationToken ct) =>
    G9CStreamTelemetry.Track(Produce(ct), "ChatHub.Subscribe", ct);
```

New metrics on the `G9SignalRSuperNetCore` meter: `g9.signalr.stream_items`, `g9.signalr.stream_first_item_ms`, `g9.signalr.stream_duration_ms`.

**Fixed — a completed upload is verified, not assumed from its name.** `BeginAsync` reported `AlreadyCompleted = true` whenever a file already existed under the requested name, without checking it against the declared size or SHA-256. Uploading a *different* file under a name already taken was therefore reported as complete though its bytes were never sent. The committed file must now match the declared length and hash; otherwise the call fails with `G9_UPLOAD_NAME_CONFLICT`. Resuming an upload id with different content (a different name, size or hash) fails with `G9_UPLOAD_METADATA_CONFLICT` rather than silently adopting the new numbers — a resume with a different chunk size is still fine, since that changes only how the bytes are carried.

Neither the upload service nor its hub methods carry an ownership parameter: authorizing who may begin, resume or download an upload remains the host's job, and path sanitisation is not object authorization.

## 2.6 — MessagePack hub protocol (opt-in), generated-client and registration fixes

**Binary hub protocol, NativeAOT-safe.** Two new opt-in packages, `G9SignalRSuperNetCore.Server.MessagePack` and `G9SignalRSuperNetCore.Client.MessagePack`, add SignalR's MessagePack protocol through [Nerdbank.MessagePack](https://aarnott.github.io/Nerdbank.MessagePack/docs/signalr.html). Its serializers come from [PolyType](https://github.com/eiriktsarpalis/PolyType) type shapes generated at compile time, so it stays AOT- and trim-safe. Under Native AOT, Microsoft's SignalR supports [only the JSON protocol](https://learn.microsoft.com/en-us/aspnet/core/release-notes/aspnetcore-9.0#signalr-supports-trimming-and-native-aot).

- The server offers MessagePack **next to** JSON, and each connection picks its protocol in the handshake. Clients can therefore move one at a time.
- The JSON protocol base64-encodes every `byte[]` (+33%). MessagePack sends raw bytes. Measured:
  - a 2 MB file upload put 2.80 MB on the wire over JSON and 2.10 MB over MessagePack;
  - G9SyncData's 500,000-row initial sync downloads 23.1 MB instead of 30.7 MB, with half the client allocations.
- The library adds shapes for its own hub types behind yours (file-transfer results and acknowledgements, presence events, binary chunks). You only declare shapes for your own types. See [MessagePack hub protocol (opt-in)](README.md#messagepack-hub-protocol-opt-in).

**Fixed — generated clients now use the client-library file-transfer types.** A shared hub assembly references the server package, so hub signatures name `G9SignalRSuperNetCore.Server.Classes.FileUpload.*` DTOs. Up to 2.5.3 the generated client kept those server types.

SignalR binds a callback's arguments using the parameter types of the *first* handler registered for it. The generated `UploadProgress(server DTO)` listener therefore broke `G9CFileUploader`'s own acknowledgement handler, which uses the client DTO: its cast failed and no server-acknowledged bytes were ever reported. Over MessagePack no acknowledgement arrived at all.

The generator now emits the identical `G9SignalRSuperNetCore.Client.FileUpload.*` twins (`G9DtBeginUploadResult`, `G9DtUploadResult`, `G9DtBeginDownloadResult`, `G9DtUploadProgress`, `G9EUploadStatus`). The wire format is unchanged. **Source change:** an override of a generated listener that takes one of these types must now use the client type (see [2.5 → 2.6](#25--26)).

**Fixed — route constants in same-project hubs.** For a hub declared in the consuming project, the generator only read a string *literal* from `RoutePattern()`. `=> Route` (the convention the samples use) silently produced `"/" + ClassName`, so the typed client connected to the wrong path and received 404. The generator now resolves `=> Route` / `=> MyHub.Route` constants, and falls back to a `const string Route` before the class name, like it already did for hubs in referenced assemblies.

**Fixed — service registration is idempotent per service collection, not per process.** `AddSignalRSuperNetCoreCore()` and `AddSignalRSuperNetCoreJwt(...)` used process-wide flags. Every service collection after the first (a second host, a test server) silently ran without the hub filter, the user-id provider, the SignalR options or JWT authentication.

**Tests and CI.** A new `G9SignalRSuperNetCore.Tests` project runs a real Kestrel server with the typed client over both protocols. The pipeline now runs it before publishing; its old test step could never run, because a template expression tested a runtime variable.

## 2.5.3 — Client multi-targets netstandard2.1 (Unity)

Makes `G9SignalRSuperNetCore.Client` usable inside game engines and other runtimes that only expose the **.NET Standard 2.1** API surface (notably **Unity 6**, whose scripting runtime cannot load net10 assemblies).

- **`G9SignalRSuperNetCore.Client` now multi-targets `net10.0;netstandard2.1`.** The net10 build is unchanged (full feature set). The netstandard2.1 build is the engine/Unity-friendly surface.
- **Per-TFM dependencies:** net10 keeps `Microsoft.AspNetCore.SignalR.Client` 10.x + `Microsoft.Extensions.Http.Resilience`; netstandard2.1 uses `Microsoft.AspNetCore.SignalR.Client` 8.x (ships a netstandard2.0 asset) and omits `Http.Resilience` (net8+ only).
- **netstandard2.1 build includes:** the core typed client base (`G9SignalRSuperNetCoreClient`), the JWT client base, `G9CClientReconnectPolicy`, `G9DtConnectionState`, `G9DtAuthorizeResult` — enough to connect, invoke, listen, auto-reconnect, and JWT-authenticate.
- **netstandard2.1 build omits (net10 only):** `G9CHttpResilience` (Polly negotiate hardening) and the resumable file upload/download client.
- **Portable rewrites:** net7+ throw-helpers (`ArgumentException.ThrowIfNullOrEmpty`, `ArgumentNullException.ThrowIfNull`) replaced with classic guards; `ValueTask.CompletedTask` → `default`; added an `IsExternalInit` polyfill (under `#if !NET5_0_OR_GREATER`) so `init`/record types compile on netstandard2.1. Behaviour on net10 is unchanged.

**Unity usage:** Unity does not restore NuGet directly and does not run the Roslyn source generator. Import the netstandard2.1 `G9SignalRSuperNetCore.Client.dll` and its transitive dependency closure into `Assets/Plugins` (e.g. via NuGetForUnity), and either hand-write the typed proxy/listeners against your shared hub interfaces or pre-generate them in a netstandard2.1 project and import the DLL. Add a `link.xml` to protect SignalR/G9 types from IL2CPP stripping.

> Note for maintainers: packaged `LICENSE.md` / icon must use `<None Include="..." Pack="true" PackagePath="" />` (the `<None Update=...>` form does not pack under multi-target → NU5030/NU5046).

## 2.5.1 — Hub-filter single-constructor fix

Bug fix for 2.5.0.

- **Fixed:** registering the hub through `AddSignalRSuperNetCoreServerHub<…>()` (or any
  `HubOptions.AddFilter<G9CHubFilter>()`) threw at startup:
  *"Multiple constructors accepting all given argument types have been found in type
  `G9CHubFilter`. There should only be one applicable constructor."* SignalR builds hub filters
  through `ActivatorUtilities.CreateFactory`, which rejects a filter type that exposes more than
  one DI-satisfiable constructor — and 2.5.0 added a second (parameterless) constructor alongside
  the `ILogger`-taking one.
- **Resolution:** `G9CHubFilter` now has exactly **one** constructor with an *optional* logger
  argument — `G9CHubFilter(ILogger<G9CHubFilter>? logger = null)`. DI resolution, the singleton
  registration, `AddFilter<G9CHubFilter>()`, and a manual `new G9CHubFilter()` (unit tests) all
  keep working; the parameterless path still routes logging to `NullLogger`. No behaviour change
  to metrics or the 2.5.0 policy-rejection logging.

## 2.5 — Server policy-rejection logging

Additive, zero-config observability for the hub policy filter.

- `G9CHubFilter` now emits a structured `Warning`-level log entry on **every** policy rejection, so operators can see *why* a hub call or connect was refused instead of only observing the client-side `HubException`. Previously rejections incremented a metric and threw, but produced no server log — a visibility gap for diagnostic / support scenarios.
- The filter resolves an `ILogger<G9CHubFilter>` from DI (wired automatically by `AddSignalRSuperNetCoreCore()`); a parameterless fallback routes to `NullLogger` so `new G9CHubFilter()` and `AddFilter<G9CHubFilter>()` both keep working. The `G9CTelemetry` metrics are unchanged.
- Event ids: `9100` (per-invocation rejection — rate limit / role / claim / connection-required, with `ErrorCode`, `Method`, `ConnectionId`, `UserId`, `Detail`) and `9101` (per-connect connection-limit rejection — `Hub`, `Dimension`, `Key`, `Limit`). Raise the minimum level for the `G9SignalRSuperNetCore.Server.Classes.Filters.G9CHubFilter` category to silence them. See [Policy-rejection logging](README.md#policy-rejection-logging).

## 2.2 / 2.3 / 2.4 — Groups & presence, streaming & resilience, distributed & secure

This release closes out Bundles 3, 4, and 5 in a single combined drop.

**Bundle 3 — Groups & presence**

- `G9CGroupManager<THub>` — strongly-typed in-process group index built on top of SignalR's group machinery. Lock-free membership through `ConcurrentDictionary<string, ConcurrentDictionary<string, byte>>`, snapshots via `ToArray`, automatic prune of empty groups. Resolved through `services.AddG9SignalRSuperNetCoreGroups<THub>()`.
- `G9CPresenceTracker` — per-user connection counts in a single `ConcurrentDictionary<string, int>`. `OnConnected` / `OnDisconnected` are lock-free; transitions between online and offline are published to a `Channel<G9DtPresenceEvent>` so a hosted service or any subscriber can fan them out. Resolved through `services.AddG9SignalRSuperNetCorePresence()`.
- `[G9AttrPresenceTracked]` (class-level) — opt-in flag the central hub filter reads on connect/disconnect to invoke the tracker. Hubs without the attribute pay no extra work.
- `[G9AttrAutoJoinGroup("name")]` (class-level, repeatable) — every new connection is added to the listed groups before `OnConnectedAsync` runs. Implemented as a hub-typed `G9CAutoJoinFilter<THub>`, registered automatically when you call `AddG9SignalRSuperNetCoreGroups<THub>()`. AOT-safe (the generic argument is resolved at compile time).
- The sample `ChatHub` carries `[G9AttrPresenceTracked]` plus `[G9AttrAutoJoinGroup("lobby")]`, and exposes `JoinRoom`, `LeaveRoom`, `SendToRoom`, `ListRoomMembers`, `ListOnlineUsers`. The console harness has a Rooms tab that exercises every method.

**Bundle 4 — Streaming & resilience**

- `G9CResilientStream.Run<T>(producer, options, ct)` — runs a producer against a bounded channel and owns it: cancels it when the consumer stops, awaits it, and completes the channel WITH its exception so a failed producer faults the consumer instead of ending the stream quietly. Prefer it.
- `G9CResilientStream.Create<T>(options)` — the lower-level producer/consumer pair, for callers that hand the writer elsewhere. Completion and producer lifetime are then the caller's.
- `G9DtStreamOptions` — capacity plus drop policy: `Wait`, `DropNewest`, `DropOldest`.
- `[G9AttrStreamBackpressure(capacity, dropPolicy)]` — declarative backpressure metadata. Hub authors can read it back through reflection (`GetCustomAttribute<…>().ToOptions()`) when constructing the stream.
- `G9CClientReconnectPolicy` (client) — drop-in replacement for `WithAutomaticReconnect()` with exponential backoff plus ±15% jitter, configurable max delay, max elapsed time. Wired by default into the generated client base.
- The sample `ChatHub` exposes `LiveTickerStream(count, intervalMs, ct)` (server→client `IAsyncEnumerable<int>`) decorated with `[G9AttrStreamBackpressure(64, Wait)]`, plus `BulkCounterStream(IAsyncEnumerable<int>)` for client→server. The console harness has a Streaming tab with Start/Stop ticker plus a Push 100 → server button (expected total 5050).

**Bundle 5 — Distributed & secure (no-TLS encryption)**

- `G9CHandshake` — managed ECDH P-256 + HKDF-SHA-256 + ChaCha20-Poly1305. Pure `System.Security.Cryptography`: AOT-safe, FIPS-validated on every supported platform, hardware-accelerated on x86-AESNI / Arm-NEON. Why P-256 not X25519/Noise IK: the BCL ships P-256 ECDHE through `ECDiffieHellman` and a vetted `ChaCha20Poly1305`; pulling in third-party crypto would defeat the AOT/MAUI promise, and ECDHE-static + AEAD gives equivalent security guarantees.
- 65-byte SEC1 uncompressed wire format for public keys, 12-byte nonce + ciphertext + 16-byte tag for sealed envelopes.
- `G9CSessionSealer` — per-connection session-key cache. Once a connection has performed `BeginSession`, hub methods can `Seal` / `Open` payloads without round-tripping the ephemeral public key on every call. Keys are zeroed on disconnect by the central hub filter.
- `[G9AttrEncrypted]` — declarative contract on hub methods that work in `byte[]` envelopes.
- `IG9DistributedBackplane` — minimal publish/subscribe abstraction so the in-process group manager and presence tracker can be replaced with a Redis or NATS implementation when scaling out. Default registration is a no-op `G9CInProcessBackplane` for single-process deployments. SignalR's own Redis backplane handles message fan-out; this interface handles the G9-specific membership state.
- The sample `ChatHub` exposes `GetServerPublicKey()`, `EncryptedEcho(byte[] ephemeralPub, byte[] envelope)` (one-shot), `BeginSession(byte[] ephemeralPub)` plus `EncryptedEchoSession(byte[] envelope)` (cached). The console harness has an Encrypted tab that runs the full round-trip and prints the SHA-256 fingerprint of the server's static public key.

**Resumable downloads (symmetric to upload)**

The 2.1 upload pipeline now has a peer for the other direction.

- `G9CFileDownloader` (client) — `DownloadAsync(serverFileName, localTargetPath, progress, ct)`. Resumes from a local `.partial` file, verifies the SHA-256 the server reported in `BeginDownload`, atomically renames on commit. Idempotent fast path: if a fully-downloaded committed file already matches the server's hash, the call returns `Completed` without re-streaming.
- `BeginDownloadAsync` / `StreamFileAsync` on `IG9UploadService` — server-side. `BeginDownloadAsync` rejects path traversal, caches the SHA-256 keyed by `(path, length, lastWriteUtc)` so it isn't recomputed on every begin call, and caps the chunk size at 4 MB. `StreamFileAsync` returns `IAsyncEnumerable<byte[]>` for SignalR's documented server→client streaming pattern.
- New error codes on the client side: `G9_DOWNLOAD_NOT_FOUND`, `G9_DOWNLOAD_HASH_MISMATCH`, `G9_DOWNLOAD_FAILED`.

**Console harness — File transfer tab**

The former File-upload tab is now File transfer with both directions:

- Upload buttons: `[ Upload ]`, `[ Upload then break ]` (cancels at 8 MB to simulate a drop), `[ Resume upload ]`.
- Download buttons: `[ Download ]`, `[ Download then break ]`, `[ Resume download ]`.
- Two progress bars — one for each direction — with throughput and elapsed time.
- A single shared transfer log so retries, breaks, and resumes are visible together.

## 2.1 — Policy attributes + resumable file upload

Version 2.1 adds the production-grade policy surface and a complete resumable file-upload pipeline. Every new feature is opt-in; if you don't apply an attribute or call a helper, runtime cost is zero.

**Declarative policy attributes** (Bundle 2):

- `[G9AttrRateLimit(perSecond: 5, burst: 10)]` — per-(connection, method) lock-free token bucket, released when the connection disconnects. Rejects with `G9_RATE_LIMITED` and emits a metric.
- `[G9AttrConnectionLimit(perUser: 5, perIp: 50)]` — class-level cap on simultaneous connections. Rejects with `G9_CONNECTION_LIMIT` before `OnConnectedAsync` returns.
- `[G9AttrConnectionRequired]` — fail-fast guard for methods that should not run on aborted connections.
- `[G9AttrRequireRole("admin")]` / `[G9AttrRequireRole("a","b")]` — shorthand for role-gated methods, returning `G9_ROLE_REQUIRED`.
- `[G9AttrRequireClaim("scope", "chat:write")]` — claim-gated methods, returning `G9_CLAIM_REQUIRED`.
- `[G9AttrTelemetry]` / `[G9AttrTelemetry("name")]` — emits `ActivitySource` spans (`G9SignalRSuperNetCore`) with connection id, user id, and outcome. On a STREAMING method the span covers the invocation only (the method returns before the first item); wrap the stream with `G9CStreamTelemetry.Track<T>` to measure the enumeration.
- `[G9AttrOneWay]` — makes a generated no-result method fire-and-forget. Without it, awaiting one waits for the server (2.7.0).

**Stable error codes** (`G9CErrorCodes`): `G9_RATE_LIMITED`, `G9_CONNECTION_LIMIT`, `G9_CONNECTION_REQUIRED`, `G9_ROLE_REQUIRED`, `G9_CLAIM_REQUIRED`, `G9_UPLOAD_TOO_LARGE`, `G9_UPLOAD_HASH_MISMATCH`, `G9_UPLOAD_UNKNOWN_ID`, `G9_UPLOAD_FAILED`. Clients switch on `HubException.Message` to render localized errors or trigger recovery.

**Built-in metrics** through `System.Diagnostics.Metrics` on the `G9SignalRSuperNetCore` meter: `g9.signalr.rate_limited_invocations`, `g9.signalr.connection_limit_rejections`, `g9.signalr.authorization_rejections`, `g9.signalr.stream_items`, `g9.signalr.stream_first_item_ms`, `g9.signalr.stream_duration_ms`. Subscribe with OpenTelemetry's `AddMeter("G9SignalRSuperNetCore")`.

**Resumable file upload** (real, not vapourware):

- `IG9UploadService` + `G9CUploadService` on the server. Append-only writes, per-id semaphore for concurrency, atomic commit at SHA-256 verify, configurable `RootDirectory` / `MaxBytes` / `PartialTtl` / `AckEveryNChunks`.
- `G9CFileUploader` on the client. Computes deterministic upload id from `(path, length, lastWriteUtc)`, hashes the file once, calls `BeginUpload` to learn the resume offset, streams the remainder via SignalR client streaming. Exposes a unified `IProgress<G9DtUploadClientProgress>` with locally-counted `BytesSent`, server-acknowledged `BytesAcknowledged`, throughput, and elapsed time. Auto-retries on transient failures with exponential backoff up to `MaxRetries`.
- **Safe resume on disconnect** by design — the partial file is preserved, the next `UploadAsync` call re-runs `BeginUpload`, gets the new offset, seeks the source file, and continues. No duplicate bytes, no corruption.
- **Tamper-detection** — declared SHA-256 is verified before the partial is committed; mismatch deletes the partial and returns `G9_UPLOAD_HASH_MISMATCH`.

**Generator improvements**:

- Detects `IAsyncEnumerable<byte[]>` (and `IAsyncEnumerable<T>` more generally) parameters as client streams and emits the right `InvokeCoreAsync` signature.
- Handles `ValueTask` and `ValueTask<T>` return types throughout.
- Threads `CancellationToken` parameters into the generated proxy without you wiring it.

**Tabbed Consolonia console test harness**:

- Five tabs: Connection, Chat, Recent messages, File upload, Rate-limit test.
- Connect/disconnect, send/receive chat with the typed `Server` proxy, fetch recent messages, upload a file with live progress bar (local + server-acked) and a Cancel button that resumes cleanly, run a 100-message burst that demonstrates the rate limiter rejecting calls with `G9_RATE_LIMITED`.

## 2.0 — Foundation hardening (Sept 2026)

Version 2.0 was the hardening release focused on correctness at scale and platform reach.

- **MAUI and NativeAOT ready.** Every library project declares `IsAotCompatible=true` and `EnableTrimAnalyzer=true`. Castle DynamicProxy is gone; the typed `Server` proxy is produced by a true Roslyn `IIncrementalGenerator` at compile time. Publishes cleanly under `PublishAot=true` with no trim warnings attributable to G9 code.
- **No reflection on the client hot path.** Server-method invocations and listener registrations are concrete typed calls; no `MethodInfo.Invoke`, no boxing of return values.
- **Pluggable session storage.** `IG9SessionStore<TSession>` abstraction. The default `G9CInMemorySessionStore<TSession>` is registered through DI; swap it for a distributed implementation to scale across processes.
- **Lock-free, race-free session counters.** `G9ASession.ConnectionCounts` and `LastActivityDateTime` are mutated through `Interlocked` only.
- **Encapsulated JWT route registry.** Underscore-prefixed static dictionary on `G9GetJwtHub` is replaced by a proper internal registry. `JwtSecurityTokenHandler` is reused process-wide.
- **Cleaner scale-out path.** No correctness-critical state in static fields. The same hub source code runs unchanged behind a Redis backplane or Azure SignalR Service.
- **Warning-clean Release build.** Zero AOT, trim, or compiler warnings attributable to G9 code.

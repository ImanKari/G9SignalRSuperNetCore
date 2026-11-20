# Hosting a hub: servers, proxies, load balancers, phones

## Contents
- Check the transports first
- IIS
- nginx and other reverse proxies
- Load balancers and scale-out
- Timeouts that must agree
- Tokens on WebSockets
- Tunnels and inspecting proxies
- TLS on phones
- Before a first production deploy

## Check the transports first

The one probe that tells you what a client will get (with a valid token if the hub is protected):

```bash
curl -s -X POST "https://example.com/hub/negotiate?negotiateVersion=1" -H "Authorization: Bearer <token>" -H "Content-Length: 0"
```

`availableTransports` must list `WebSockets`. With only `ServerSentEvents` and `LongPolling`, MessagePack clients fall
back to one HTTP request per message (SSE cannot carry binary), and a proxy that buffers bodies stalls them.

## IIS

- Install **Web Server -> Application Development -> WebSocket Protocol** on every IIS host (Windows Server:
  `Install-WindowsFeature Web-WebSockets`; check: `Get-WindowsFeature Web-WebSockets`). Without it negotiate silently
  offers no WebSockets; a large sync once hung at 89 % through a tunnel because of it. Kestrel and Docker hosts need
  nothing.
- With ARR as a reverse proxy in front: WebSockets enabled on both sites, response buffering off (`responseBufferLimit=0`)
  for long polling, and the ARR timeout longer than the hub's keep-alive.
- The app-pool identity needs Modify on the upload root (`transfers.md`) on every node.

## nginx and other reverse proxies

```nginx
location /hub {
    proxy_pass http://app;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;   # map $http_upgrade -> "upgrade" / "close"
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 120s;                            # > the hub's keep-alive and the clients' server timeout
    proxy_buffering off;                                # long polling and SSE need it
    client_max_body_size 8m;                            # >= one upload chunk + framing for long-polling uploads
}
```

Behind any proxy, the app calls `app.UseForwardedHeaders(...)` with the proxy's address in `KnownProxies` /
`KnownNetworks`; otherwise per-IP limits (`[G9AttrRateLimit(Scope = Ip)]`, `[G9AttrConnectionLimit(perIp)]`, the
authorize throttle) see one address — the proxy's — and every client shares one allowance.

## Load balancers and scale-out

- **Sticky sessions** for the hub path whenever clients negotiate: negotiate lands on one node and the connect on the
  next; the other node answers 404 / "No Connection with that ID". Affinity by cookie or by `id` query parameter.
- Clients that skip negotiation (`WebSocketsFirst` on .NET, `skipNegotiation` / the Lynx native WebSocket) need no
  affinity for the connect itself — but resumable uploads still do (a partial lives on one node).
- Cross-node messaging (`Clients.All`, groups, users on another node): a Redis backplane
  (`Microsoft.AspNetCore.SignalR.StackExchangeRedis`) or Azure SignalR Service. The library's policies stay per node
  (`server.md`), and session state needs a distributed `IG9SessionStore<TSession>`.
- Linux at scale: raise `ulimit -n`, `net.core.somaxconn`, the ephemeral port range; Kestrel
  `MaxConcurrentConnections` / `MaxConcurrentUpgradedConnections`. One process holds on the order of 100k WebSockets when
  tuned.

## Timeouts that must agree

Server `KeepAliveInterval` (default 15 s) < clients' server timeout (.NET 60 s here, TypeScript 30 s; at least 2x the
keep-alive) < every idle timeout on the path (proxy read timeout, load balancer idle timeout, NAT/firewall). A path that
drops idle connections faster than the keep-alive shows as reconnects every N seconds with no error on the server.

## Tokens on WebSockets

Browsers and the Lynx native WebSocket cannot send an `Authorization` header on the upgrade: the token travels as
`?access_token=`. `AddSignalRSuperNetCoreJwt` reads it for the hub path; a hand-wired JWT setup needs
`JwtBearerEvents.OnMessageReceived` to do the same. Query strings land in access logs: redact `access_token` in the
proxy's log format and the app's request logging.

## Tunnels and inspecting proxies

Development tunnels and corporate proxies that inspect or buffer bodies break streaming transports: long polling stalls,
SSE never flushes, MessagePack frames arrive late. Prefer WebSockets end to end; when a tunnel needs its own header (an
access key, a bypass flag), add it to the client's `headers` / `configureHttpConnection`, which reach negotiate and the
upgrade alike. To test a host without WebSockets on purpose, put a proxy in front that strips `WebSockets` from the
negotiate answer and refuses upgrades; the Lynx client then needs `longPollingFallback: true`.

## TLS on phones

- Android 13 and older ship root certificates in firmware (updatable roots came with Android 14), and Android does no AIA
  fetching: a server chain that works in a browser can fail in an app with "Trust anchor for certification path not
  found". Serve the full chain (leaf + intermediates) from the server, choose a widely distributed root, and if an app
  must trust a newer root, bundle it and validate against it explicitly for that host — never disable validation.
- .NET clients route SignalR's trust through `configureHttpConnection` (`HttpMessageHandlerFactory` and the WebSocket
  options' `RemoteCertificateValidationCallback`): BOTH negotiate and the WebSocket must use the same policy, or one
  works and the other fails.
- Lynx on Android: hand the app's `OkHttpClient` to `G9SignalRLynxModule.useHttpClient` so the WebSocket uses the app's
  TLS policy; iOS uses the system trust store.
- Mobile operating systems suspend sockets of backgrounded apps: expect a reconnect on resume, and call `start()`
  (TypeScript) or `ConnectAsync` when the app returns to the foreground or the network comes back.

## Before a first production deploy

- [ ] negotiate lists `WebSockets` through the public address (above)
- [ ] sticky sessions on the hub path (unless every client skips negotiation and no resumable transfer crosses nodes)
- [ ] forwarded headers configured; per-IP limits tested from two addresses
- [ ] idle timeouts on the path longer than the keep-alive; `access_token` redacted in logs
- [ ] upload root outside the web root, writable by the app identity on every node, with space for partials
- [ ] the full certificate chain served; a phone on the oldest supported OS connects

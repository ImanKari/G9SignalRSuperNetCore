# The TypeScript twin and the parity rule

`@g9tm/signalr-supernetcore-client` (`js/packages/client/`) is the twin of `G9SignalRSuperNetCore.Client`: same hub
methods, same DTO member names, same `G9_*` codes, same protocols. The map of every member is
`js/packages/client/PARITY.md` — read the section of the member you touch before changing either side.

## The rule

Every change to the public surface of the .NET client is made in the TypeScript package in the same commit, and the
other way round; a change to the server contract both use (hub method names `BeginUpload`, `UploadChunks`,
`BeginDownload`, `DownloadChunks`, `G9Ping`, `Authorize`/`AuthorizeResult`; DTO member names; codes) reaches both
clients. One side only = not done. Public surface that PARITY.md does not list yet follows the same rule under TypeScript
naming (camelCase members, `G9` prefix kept on types: `G9Client`, `G9FileUploader`, `G9ErrorCodes`).

## The mechanical guard

`js/packages/client/test/parity.test.ts` reads the .NET sources beside the package and fails when the error codes, the
file-transfer and authorize DTO property names, the upload status values or the quality thresholds drift. In CI
(`CI` or `G9_REQUIRE_PARITY_SOURCES` set) missing .NET sources are a failure: a moved folder once turned the suite into
a silent skip. When you move a .NET file it reads, update the paths at the top of the test in the same commit.

## Deliberate differences (do not "fix" them)

PARITY.md § "Deliberate differences" is the list; the ones that surprise people:

- The TS client never gives up reconnecting (0, 1, 2, 5, 10, 20 s, then 30 s, ±20 %), retries the INITIAL connect and
  restarts after a final close; .NET tries once and gives up after 5 minutes. `G9ReconnectPolicy.exponential()`
  reproduces the .NET curve.
- `start()` while the client waits out a retry delay — or while SignalR's own automatic reconnect waits — connects at once
  (2.13): a caller who asks for the connection now must not wait for a back-off earlier failures grew.
- Stateful reconnect is ON by default in TS, off in .NET; server timeout 30 s in TS, 60 s in .NET; keep-alive 15 s both.
- No `WebSocketsFirst` in TS (SignalR JS reads transport options once); `transport: 'websockets'` + `skipNegotiation`
  pins it, `'websockets-or-longpolling'` negotiates both (never Server-Sent Events: text only, no MessagePack).
- Upload ids: a file path uses the .NET key `lower(fullPath)|length|lastWriteTicks` on every platform; a Blob/bytes source
  uses `name|size|lastModified`.
- In-memory downloads throw `G9TransferError`; `downloadToFile()` behaves exactly like .NET.

## Writing TypeScript here

- No web-only API in shipped code: the package also runs on Lynx's background thread (`lynx.md`): base64/UTF-8 helpers
  are in `src/internal`, SHA-256 is `src/sha256.ts`, files go through the `G9FileSystem` seam (`src/fileSystem.ts`),
  bytes through `G9ByteSource` (`src/byteSource.ts`).
- Shipped code is ES2019 with the ES2019 library (`js/tsconfig.base.json`); `npm run check:lynx` scans `dist/` for
  anything newer.
- Exports are in `src/index.ts` (and `src/node/` for `./node`); `VERSION` there is checked by `npm run check:versions`.
- Tests: vitest under `js/packages/client/test/`, plus `test/lynxsim/` run in the Lynx-shaped sandbox.

# Resumable upload and download

Server: `G9SignalRSuperNetCore/G9SignalRSuperNetCore.Server/Classes/FileUpload/` (`IG9UploadService`,
`G9CUploadService`, `G9CUploadCleanupService`, options and DTOs). Clients: `G9CFileUploader` / `G9CFileDownloader`
(`…Client/FileUpload/`) and `G9FileUploader` / `G9FileDownloader` (`js/packages/client/src/fileTransfer/`). Consumer
snippets: README "Resumable file upload" / "Resumable file download".

## The protocol (wire contract — both clients, same names)

| Step | Hub method | Notes |
|---|---|---|
| Begin | `BeginUpload(uploadId, fileName, totalBytes, chunkSize, declaredSha256Hex)` -> `G9DtBeginUploadResult` | returns the resume offset (`BytesAlreadyReceived`); chunk size capped at 4 MB by the server |
| Stream | `UploadChunks(uploadId, IAsyncEnumerable<byte[]>)` -> `G9DtUploadResult` | server pushes `UploadProgress(G9DtUploadProgress)` every `AckEveryNChunks` |
| Download | `BeginDownload(fileName, resumeFrom, chunkSize)`, `DownloadChunks(…)` stream | SHA-256 verified before the result is handed over |

- The upload id is deterministic: from a file path, `lower(fullPath)|length|lastWriteTicks` hashed — the SAME on .NET,
  Node and Lynx (`fileStat` returns .NET `FileInfo` facts), so an interrupted upload resumes after an app restart.
- Refusals at `BeginUpload` (`G9_UPLOAD_FORBIDDEN`, `_TOO_LARGE`, `_NAME_CONFLICT`, `_METADATA_CONFLICT`) are thrown as a
  `HubException`; the hub must rethrow the service's `InvalidOperationException("G9_…")` as `HubException(message)` or the
  code is lost.
- Not connected at the start of an attempt: the uploader waits up to `ReconnectGrace` (2 min) via
  `WaitUntilConnectedAsync`, then throws `TimeoutException`. The TS downloader waits the same way; the .NET downloader
  retries `BeginDownload` with the transfer backoff instead (a documented difference).

## Server storage

- In flight: `{RootDirectory}/{PartialSubdirectory}/{uploadId}.bin` + `{uploadId}.meta` (source-generated JSON).
- Commit: SHA-256 checked, then an atomic rename to `{RootDirectory}/{fileName}` (a timestamp suffix on a collision);
  `StoredFileName` on the result says which name was used — download by that name.
- Options: `PerUserNamespace` (partials under `{owner}-{hash}__{uploadId}`), `RandomizeCommittedNames` (`{32 hex}{.ext}`),
  `Authorize` hook (refuse any operation with `G9_UPLOAD_FORBIDDEN`), `PartialTtl` (24 h), `CleanupInterval` (10 min;
  `null` turns the sweep off; it deletes `.bin` and `.meta` together).
- Pass the owner: `BeginAsync(Context.UserIdentifier, …)` and `AppendChunksAsync(Context.UserIdentifier, …)`; the
  overloads without the owner treat the caller as anonymous. Custom `IG9UploadService` implementations get default
  owner-aware overloads that ignore the owner — override them to honour ownership.

## Guarantees (tests: `UploadIdentityTests`, `UploadOwnershipTests`)

Append-only writes; replaying a chunk never duplicates bytes (offset vs file length); declared SHA-256 verified before
commit (`G9_UPLOAD_HASH_MISMATCH` deletes the partial); writes serialized per `uploadId` through a `SemaphoreSlim`,
different uploads in parallel; a cancellation keeps the partial for the next call.

## Limits to say out loud

- A partial lives on the node that first received chunks: behind a load balancer without sticky sessions a resume can
  land elsewhere and start over (`hosting.md`).
- Put `RootDirectory` outside the web root and give the app identity write access to it; the repository's `.gitignore`
  excludes `**/uploads/` and `**/.partial/`.
- `MaximumReceiveMessageSize` must admit one chunk plus framing; MessagePack carries bytes raw, JSON base64 (+33 %).

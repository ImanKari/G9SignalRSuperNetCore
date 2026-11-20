# The source generator: typed clients at build time

`G9SignalRSuperNetCore/G9SignalRSuperNetCore.SourceGenerator/` is a Roslyn `IIncrementalGenerator` (netstandard2.0,
`Microsoft.CodeAnalysis.CSharp` 4.14) packed INSIDE the Server package under `analyzers/dotnet/cs`. It finds every
`G9AHubBase…` subclass in a compilation and emits an AOT-safe client for it.

## The pipeline

| File | Does |
|---|---|
| `G9HubClientGenerator.cs` | Entry: syntax provider for hub classes, combines with the compilation, reports diagnostics |
| `G9Parser.cs` | Symbols -> a `HubModel` (methods, parameters, return kinds, route, listener interface, XML docs) |
| `G9Emitter.cs` | `HubModel` -> C# source |
| `G9ClientTwins.cs` | Maps the server's file-transfer DTOs to their `G9SignalRSuperNetCore.Client.FileUpload` twins |
| `G9Diagnostics.cs` | The stable diagnostic ids |

Keep the model equatable (records of value types and strings, no symbols) so incremental caching holds: a model that
captures an `ISymbol` re-runs the emitter on every keystroke in a consumer's IDE.

## What it emits per hub (`{Hub}.g.cs`)

- `I{Hub}Methods` — the hub's methods; `Task`, `Task<T>`, `ValueTask`, `ValueTask<T>`, `IAsyncEnumerable<T>`,
  `CancellationToken` parameters.
- `I{Hub}Listeners` — mirrors the hub's client interface.
- `{Hub}Client` — partial class bound to `serverUrl + Route`, with the typed `Server` proxy and no-op listener overrides
  (registered as typed `Connection.On<…>` calls in `RegisterListenerMethods()`).
- `{Hub}ServerProxy` — one `InvokeCoreAsync` / `InvokeCoreAsync<T>` / `StreamAsyncCore<T>` call per method;
  `SendCoreAsync` only for `[G9AttrOneWay]` (since 2.7 an awaited `Task` really waits for the server).
- XML docs of hub methods and listeners are copied, so IntelliSense works on the client.
- `G9Ping` and `[G9AttrExcludeFromClientGeneration]` methods are skipped; streaming is detected from the declared return
  type (no IL2070).

## Consumer layouts (README "Auto-generated typed client")

A: one project references Server + Client. B (recommended): a Shared project with the hub and the client interface
references Server; the server and the client reference Shared (+ Client). C: the client references Server with
`PrivateAssets="all"` for the analyzer only, so ASP.NET Core never reaches a MAUI app. A hub in the same project as its
client that declares `RoutePattern() => Route` connects to `Route` (fixed in 2.6; before, `/<ClassName>`).

## Diagnostics (stable ids — never renumber)

| Id | Meaning |
|---|---|
| G9001 | Hub method has an unsupported return type |
| G9002 | Listener method must return `Task` or `ValueTask` |
| G9003 | Hub method has too many parameters |
| G9004 | Generic hub methods are not supported |
| G9005 | Hub does not declare a route pattern |
| G9006 | The listener interface could not be located |
| G9007 | Internal generator error (always a bug here: add a test that reproduces it) |

A new diagnostic takes the next id and a row in `AnalyzerReleases.Unshipped.md`; moving rows to `Shipped.md` is part of a
release. Removing or reusing an id is a breaking change.

## Changing the generator

- Test through a consumer compilation: `G9SignalRSuperNetCore.Sample.Shared` builds the sample hub with the generator,
  and `G9SignalRSuperNetCore.Tests` calls the generated client against a real Kestrel host — a change shows up there or
  nowhere. Look at the output under `obj/Generated/G9SignalRSuperNetCore.SourceGenerator/`.
- A change to what the proxy calls (method names, argument order, streaming) is a wire change: run the TypeScript
  `parity.test.ts` too and check PARITY.md.
- Generated code must stay warning-free under the consumer's analyzers (nullable on, AOT/trim analyzers on).

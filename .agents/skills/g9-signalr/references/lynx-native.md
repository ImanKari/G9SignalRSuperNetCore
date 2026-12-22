# The Lynx native module: contract, codegen, platforms

## The contract

`js/packages/lynx/types/g9-signalr-lynx-module.d.ts` is the single source. Every reply is an envelope
`{ ok, value | error: { code, message } }`. Sockets deliver events through `wsPoll` (one outstanding poll per socket,
events batched), so ONE JavaScript adapter (`src/native.ts`) works over Lynx's callback bridge (Android, iOS) and
Lynxtron's promise bridge.

| Methods | Android (`android/src/main/java/com/g9tm/signalrlynx/`) | iOS (`ios/src/`) | Lynxtron (`src/lynxtron/`) |
|---|---|---|---|
| `wsOpen`, `wsSendText`, `wsSendBinary`, `wsClose`, `wsPoll` | `core/G9SocketCore.kt` (OkHttp 4.12) | `core/G9SignalRSocketCore.m` (`NSURLSessionWebSocketTask`, 64 MiB messages) | Node's `WebSocket` (or `ws`) |
| `fileStat`, `fileRead`, `fileWrite`, `fileMove`, `fileDelete` | `core/G9FileCore.kt` | `core/G9SignalRFileCore.m` | `nodeFileSystem` |
| `capabilities` | `G9SignalRLynxModule.kt` | `G9SignalRLynxModule.m` | bridge |

`fileStat` returns the .NET `FileInfo` facts (`FullName`, `Length`, `LastWriteTimeUtc.Ticks` as a decimal string) so an
upload id computed on Lynx equals the .NET one.

## Changing the contract: all of it, together

1. Edit the `.d.ts`; `npm run codegen -w packages/lynx` regenerates `generated/` and the platform specs.
2. Android: `G9SignalRLynxModule.kt` + `core/`; iOS: `G9SignalRLynxModule.m` + `core/`; Lynxtron: `src/lynxtron/index.ts`;
   the adapter `src/native.ts`.
3. Tests: a JVM test for the Kotlin core (`android/src/test/…`), the iOS core check where it can run, the Node
   implementation's tests (`test/webSocket.test.ts`, `test/client.test.ts`), and a row in
   `js/packages/lynx/Native-Validation-Pending.md` for what only a device proves.

## Android bridge parameter types (the trap)

Lynx's Android bridge accepts only `Callback`, `ReadableMap`, `ReadableArray`, `byte[]`, `String`, primitives (and
`Promise`/`Dynamic`). ONE `Object`/`Any?` parameter leaves the WHOLE module without methods in JavaScript ("Got unknown
param class: Object"). `@lynx-js/autolink-codegen` 0.6.0 writes `Object` for functions, objects, arrays and
ArrayBuffers, so `npm run codegen` runs `scripts/android-bridge-types.mjs --fix` after it; the Kotlin overrides take
`Callback?`, `ReadableMap?`, `ReadableArray?`, `ByteArray?`. `npm test` re-checks spec + module against the declaration;
`npm run check:android-module` compiles every signature with Lynx's own `LynxMethodWrapper`
(`android-check/src/test/kotlin/com/g9tm/signalrlynx/LynxBridgeSignatureTest.kt`). The same script exists in other G9
Lynx native packages: a fix to it is copied to every copy.

## Platform notes

- **Android:** Autolink links `android/` from `node_modules` (`lynx.lib.json`); `lynx-processor` generates the provider.
  minSdk 26, compileSdk 36. Sockets use the module's own OkHttp client unless the host hands over its own:
  `G9SignalRLynxModule.useHttpClient { appClient }` from `Application.onCreate`, read lazily at the first `wsOpen`; the
  WebSocket timeouts are re-applied (read 0, ping 0, connect 20 s, write 30 s). That is how a debug build trusts its dev
  server's certificate for that host only, or routes through a proxy. Events arrive on OkHttp threads: never touch Lynx
  objects from them, queue for `wsPoll`.
- **iOS:** CocoaPods Autolink adds the `g9tm-signalr-lynx` pod; the podspec accepts the Lynx 4.2 and 4.3 lines (`-dev` builds
  included). Register the module where the host builds its `LynxConfig` (`[config registerModule:G9SignalRLynxModule.class]`);
  there is no self-registration. No equivalent of `useHttpClient` yet: iOS uses `NSURLSession`'s default trust — a
  documented difference.
- **Lynxtron:** the preload exposes `createG9SignalRBridge()` in the same `contextBridge.exposeInLynxBTS({...})` call as
  the app's other APIs. Node 22's WebSocket reports a refused connect with `error` and never `close` (readyState stuck at
  CONNECTING): the bridge closes it itself so the client sees `close` 1006.
- **Versions:** the module's version constants (Android `VERSION`, iOS `G9SignalRLynxVersion`, the podspec, the
  Lynxtron capabilities) equal the package version; `npm run check:versions` checks them.

## Commands (from `js/`)

`npm run test:android-jvm -w packages/lynx` (Kotlin core on the JVM; JDK 17+, Gradle 8.14 found by
`scripts/run-gradle.mjs`), `npm run check:android-module -w packages/lynx`, `npm run test:ios-core -w packages/lynx`
(Apple clang on macOS, GNUstep on Linux/WSL — GNUstep has no NSURLSession WebSocket, so the iOS socket core needs a Mac).

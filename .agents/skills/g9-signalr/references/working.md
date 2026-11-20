# Working on the library: the rules of every change

## Contents
- Public API is the whole surface
- Done means every side
- Code rules
- Tests: what changed, and its side effects
- Git and publishing
- Keeping the knowledge true
- The boundary

## Public API is the whole surface

Six packages ship under ONE version (`architecture.md`). Every public type, hub method name, DTO member name, `G9_*`
error code, log event id and native-module method is public API: consumers compile against it, and the names are the wire
format (MessagePack encodes DTOs as maps keyed by member name; JSON uses the same names).

- Add, never rename or reorder: a new enum value goes last (existing values keep their numbers); a new option is off by
  default; a new overload must not change which overload an existing call binds to.
- A behaviour change that a consumer can notice gets a numbered item in the README's `## Migration guide` and a line
  in `CHANGELOG.md` saying how to keep the old behaviour.

## Done means every side

A change is done only when every side has it, in the same commit:

1. **.NET client surface** (methods, options, reconnect behaviour, error codes, file-transfer DTOs, hub method names the
   client calls) -> the same change in `js/packages/client` under TypeScript naming, a row in
   `js/packages/client/PARITY.md`, a test on both sides (`parity.md`).
2. **Server contract** both clients rely on (hub method names, DTO member names, `G9_*` codes, `G9Ping`,
   `Authorize`/`AuthorizeResult`) -> both clients; `parity.test.ts` stays green.
3. **Native module contract** (`js/packages/lynx/types/g9-signalr-lynx-module.d.ts`) -> codegen, Android, iOS, the
   Lynxtron bridge and the JS adapter together (`lynx-native.md`).
4. **Docs move with the code**: the README section of the feature, the package READMEs, PARITY.md, `CHANGELOG.md`.
   A behaviour that cannot exist on one side (a file path in a browser, a `Blob` in .NET) is a documented difference
   in PARITY.md, never a silent gap.

## Code rules

- Naming: `G9` prefix on public types; `G9C…` concrete classes, `G9A…` abstracts, `G9Dt…` DTOs, `G9Attr…` attributes,
  `G9E…` enums, `IG9…` interfaces. File-scoped namespaces, XML docs on every public member.
- `dotnet build -c Release` has zero warnings, AOT and trim warnings included. No `Reflection.Emit`, no runtime proxies,
  no reflection on the client hot path; JSON through source-generated contexts. Hub base constructors carry
  `[RequiresDynamicCode]` (ASP.NET Core's typed `Hub<T>` needs it) so AOT servers see the warning instead of a surprise.
- No correctness-critical state in statics: two hosts in one process must not share registrations (registration is
  idempotent per service collection).
- New cryptography uses BCL primitives only (`System.Security.Cryptography`) and ships with property-based tests.
- The TypeScript code that ships targets ES2019 and the Lynx background thread (`lynx.md`); tests may use newer APIs.
- A new public feature gets a sample in `G9SignalRSuperNetCore.WebServer` / `.ConsoleClient` when it has a visible effect.

## Tests: what changed, and its side effects

Run the tests of the parts you changed and of what they can affect, not every suite every time (`testing.md` maps a
change to its tests). The whole matrix runs for a release, a cross-cutting change (the hub filter, the protocol, the
native contract) or when a targeted run surprises you. A device-only fact goes into
`js/packages/lynx/Native-Validation-Pending.md` until a run on a real runtime proves it, with the command and the date.

## Git and publishing

- All work goes on `main`; no branch, no pull request. `git pull --rebase` before every push (another agent may have
  pushed).
- Commit as soon as a change is verified, with a message that lets another agent understand what changed and why
  (subject: version or area + the effect; body: the cause, the fix, what was checked).
- Push to `origin` (Azure DevOps); the pipeline mirrors `main` and tags to GitHub, which is read-only.
- A change to shipped code ships in a release (`release.md`); a change to documentation, tests or skills alone needs none.

## Keeping the knowledge true

Updating the knowledge is part of the task, not a later task. After every task:

| Question | If yes |
|---|---|
| Did a fact you relied on turn out wrong or old? | Correct it where it is written, in the same commit |
| Did a method, path, command or check change? | Edit its reference in the same commit |
| Did you learn what the next agent needs (a cause, a trap, a number that holds)? | Add it next to the rule it changes |
| Is a line or file no longer true or used? | Delete it; git keeps the history |
| A new topic with no home? | A new reference plus one row in `SKILL.md` |

A lesson is a rule with its reason ("Never X: Y happened"), in present tense — not a story, not a date of work. A network
drop or a busy machine is not a lesson. Once is a note; twice is a rule. Then `node scripts/skills.mjs` must pass.

Every report ends with one line: `Knowledge: changed <files>` or `Knowledge: nothing, because <reason>`.

## The boundary

This is a general library. Never write the name of a product, company, person, server, domain, private address,
account or key of anyone who uses it — in code, tests, samples, docs or commit messages. Use `example.com`,
`com.example.app`, `<TEAM_ID>`, `<token>`. `node scripts/skills.mjs` scans every tracked file for known product words
(kept as hashes), private networks and secret-shaped strings; `G9_FORBIDDEN_WORDS=a,b` adds words for one run.

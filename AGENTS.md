# G9SignalRSuperNetCore — agent instructions

Any agent, any tool (Claude Code, Codex, Cursor, Copilot, Gemini…). The knowledge is one skill in the Agent Skills
format: `.agents/skills/g9-signalr/SKILL.md` (Claude Code reads its generated copy in `.claude/skills/`). Load it, then
read only the references its rows name.

This repository is a redistributable library family: four NuGet packages (.NET) and two npm packages (TypeScript for
browsers, Node and Lynx) released together under ONE version. Every public type, hub method name, DTO member name, error
code and native-module method is public API and wire format.

## Always

- **One change, every side:** a change to the .NET client, the server contract or the Lynx native contract is done only
  when the TypeScript client, PARITY.md, Android, iOS and Lynxtron have it too (`references/working.md`).
- **Test what you changed** and its side effects (`references/testing.md`); the full matrix for releases and
  cross-cutting changes. `dotnet build -c Release` stays warning-free, AOT and trim included.
- **More than one computer works on this repository: pull first, push last.** Before you read or change anything:
  `git status`, then `git pull --rebase` (a change or a commit that is not yours: look at it, never throw it away).
  Commit and push every finished piece before you report; unfinished work goes to a pushed `wip/<topic>` branch and is
  named in the report. Nothing stays on one computer only: the next chat may start on the other.
- **Work on `main`**, no branch, no pull request. Commit as soon as a change is verified, with a message another agent
  can follow; `git pull --rebase` before every push. A change to shipped code ships in a release
  (`references/release.md`); docs, tests or skills alone need none.
- **The boundary:** this library names no product, company, person, server, domain, private address or key of anyone who
  uses it. Placeholders only (`example.com`, `com.example.app`, `<token>`). Never write a secret anywhere.
- **The knowledge is part of the task:** correct what turned out wrong, add what the next agent needs next to the rule it
  changes, delete what went stale. Then `node scripts/skills.mjs` (also part of `npm run verify` in `js/`).
- Every report ends with `Knowledge: changed <files>` or `Knowledge: nothing, because <reason>`.

## The structure stays cheap

`scripts/skills.mjs` enforces it: a `SKILL.md` is a router of at most 1,500 tokens with a description of at most 300
characters; a reference is one topic, at most 220 lines and 5,000 tokens, with a `## Contents` list over 100 lines; this
file at most 70 lines. Split a file instead of raising a limit. History goes to `CHANGELOG.md`, never into a reference.
People read `README.md` (packed into every NuGet package) and `README.fa.md`.

## Commands

```powershell
dotnet build G9SignalRSuperNetCore/G9SignalRSuperNetCore.sln -c Release
dotnet test G9SignalRSuperNetCore/G9SignalRSuperNetCore.Tests -c Release
```

```bash
cd js && npm ci && npm run verify          # skills, versions, typecheck, tests, Lynx sandbox, build, Lynx runtime gate
node scripts/skills.mjs                    # from the root: the knowledge checks (and the .claude/skills copies)
```

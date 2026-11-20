# Releasing a version

## Contents
- One coordinate, every copy
- The checklist
- What the pipeline does, in order
- Secrets and one-time permissions
- Releasing by hand (the pipeline cannot run)
- After the release: the consumers

## One coordinate, every copy

`<G9PackageVersion>` in `G9SignalRSuperNetCore/Directory.Build.props` versions the four NuGet packages and the embedded
generator. The npm side must equal it: `version` in `js/packages/*/package.json`, the client pins in
`js/packages/lynx/package.json`, `VERSION` in both `src/index.ts`, the Lynxtron capabilities version, Android
`G9SignalRLynxModule.VERSION`, iOS `G9SignalRLynxVersion` and the podspec, the lockfile entries, and the READMEs' install
lines and "current release" markers. `npm run check:versions` (from `js/`) lists every place that disagrees; it runs in
`npm run verify`. Semantic versioning: a fix is a patch, an additive feature a minor, a break a major (and a migration
section in the README).

## The checklist

1. `git pull --rebase`; check nuget.org and npm for the next FREE number (another line of work may have taken one).
2. Bump every copy (above); write the `CHANGELOG.md` entry (`## x.y.z — the effect in one line`, then what changed, why,
   what a consumer does); a consumer-visible behaviour change also gets a README migration item.
3. Move shipped analyzer rows from `AnalyzerReleases.Unshipped.md` to `Shipped.md` when the generator changed.
4. The full matrix of `testing.md` green; `node scripts/skills.mjs`.
5. Commit (`Release x.y.z: <the effect>`) and push `main`. The pipeline publishes.
6. Watch the run to the end; then verify: `nuget.org` lists the four packages at x.y.z, `npm view
   @g9tm/signalr-supernetcore-client version` and `…-lynx version` say x.y.z, the tag `vx.y.z` exists on `origin` and
   on the GitHub mirror.

## What the pipeline does, in order

`azure-pipelines.yml` (Azure Pipelines, trigger `main`, `windows-latest`):

1. Validate the API keys; restore; build the solution in Release; run the .NET tests.
2. Node 22: `npm ci && npm run verify` in `js/`; the interop run against the sample server; the Android JVM tests and the
   module compile check; `npm run pack:all`; the tarballs attached as the `npm` artifact.
3. Push the four `.nupkg` to nuget.org with `--skip-duplicate` (re-running a version is harmless).
4. Publish both npm packages when `NpmToken` is set (a version already on npm is skipped); without it, a warning and the
   tarballs stay attached.
5. Tag the commit `v<version>` (annotated) — only on `main`, only when everything before succeeded, only when every
   package glob holds a `.nupkg` of exactly that version. An existing tag is never moved. A tagging problem is a
   WARNING (the run ends "succeeded with issues"): the packages are already public.
6. Mirror `main` and the tags to GitHub (read-only copy; no `.github/workflows`).

## Secrets and one-time permissions

Secret pipeline variables: a NuGet API key (push), `NpmToken` (an npm automation token with publish rights to the
`g9tm` organization), a GitHub token for the mirror. Never write any of them into a file, a log or a commit; the scripts
read them from the environment.

The tag is pushed with the pipeline's own `System.AccessToken`: in Azure DevOps, Project settings -> Repositories -> this
repository -> Security, the `<project> Build Service (<organization>)` identity needs **Contribute** AND **Create tag** =
Allow (without Contribute the push fails: `TF401027 … GenericContribute`).

Pipeline traps already paid for:
- A template expression (`${{ }}`) is evaluated at compile time: a runtime variable used there is never seen.
- Writing the secret macro literally inside an inline script makes Azure expand it in the comparison too; compare with
  `('$' + '(NpmToken)')`.
- npm writes notices to stderr on success: under `ErrorActionPreference=Stop` Windows PowerShell turns that into a
  failure. Decide on exit codes.

## Releasing by hand (the pipeline cannot run)

When the hosted minutes are used up or the agent pool is down, do the pipeline's steps in its order:

1. Bump, test and commit as above; `git tag -a vx.y.z -m "Release x.y.z"`; push `main` and the tag to `origin`.
2. In a CLEAN clone of the tag in a short path, `CI=true`: `dotnet build G9SignalRSuperNetCore/G9SignalRSuperNetCore.sln
   -c Release`, then `dotnet pack` each of the four library projects `--no-build -o <out>`.
3. Mirror `main` and the tag to GitHub BEFORE publishing (source links point there). Use a token through
   `http.extraheader` with `GIT_TERMINAL_PROMPT=0` and an empty `credential.helper`, so a refused token fails at once
   instead of hanging on a credential prompt; prove it with `git ls-remote` first.
4. `dotnet nuget push <each .nupkg> --source https://api.nuget.org/v3/index.json --skip-duplicate --api-key <from env>`.
5. In `js/` (the working copy where `npm run verify` just passed, `git status` clean at the tag): `npm run pack:all`,
   then `npm publish artifacts/npm/<tgz> --access public` with a temporary `--userconfig` holding the token.
   A fresh `npm ci` can fail on a dependency the registry withdrew; the tarballs hold only `dist/`, so packing from the
   verified working copy gives the same bytes.

## After the release: the consumers

Every library and app that consumes these packages moves to the new version and bumps its own version: the .NET client
and its MessagePack package must stay on ONE version in an app (a mismatch restores silently and fails at runtime). A
consumer that re-exports or wraps this library (a sync engine on top of it, for example) releases too, so its own
consumers get the fix. A private feed that mirrors nuget.org may cache the version list for hours: push the same
`.nupkg` to its hosted repository when a consumer needs the version at once.

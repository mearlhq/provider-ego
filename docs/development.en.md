# Development and publishing

[简体中文](development.md) | English

[Back to README](../README.en.md)

## Build and install locally

Run `pnpm install --frozen-lockfile --ignore-scripts` to install build dependencies. The Provider worker bundles `@mearl/native-host/page-runtime`. To build against an unpublished SDK, build the core checkout and run `pnpm --dir packages/native-host pack --pack-destination /tmp`. Then run `MEARL_EGO_NATIVE_HOST_PACKAGE=/absolute/path/to/native-host.tgz pnpm build` in this checkout. The build caches the archive contents for subsequent `pnpm typecheck` and `pnpm test` runs. Use `pnpm build` with the locked SDK. Install and register a local build with `npx @mearl/setup provider install '@mearl/provider-ego@/absolute/path/to/provider-ego'`.

Ego owns Space authorization and handoff. Pages in the same Space share Ego's native CDP transport, and the page runtime manages a dedicated CDP session per target. Handoff suspends page actions and capture. The Provider reads the bundled runtime's page and capture actions from `CDP_PAGE_RUNTIME_ACTIONS`.

## Validation

```bash
pnpm typecheck
pnpm test
pnpm build
node scripts/control-smoke.mjs

MEARL_EGO_TEST_APP=example-app \
MEARL_EGO_TEST_RUNTIME='typeof ExampleBridge === "object"' \
MEARL_EGO_TEST_UA='ExampleApp/' node scripts/live-smoke.mjs
```

`control-smoke.mjs` uses loopback pages in two new test Spaces. It checks that handoff cancels an in-flight action, revocation blocks writes, and resume restores page access. It also confirms that the second Space keeps its own page and capture lease even though it has the same numeric tab ID. The script closes the Spaces it creates.

`live-smoke.mjs` requires an installed App capability. Replace the example variables with its ID, a boolean expression detecting its page bridge, and a UA substring. The expression must return false after clearing the App. The script creates a dedicated Space and checks input, clicks, handoff blocking, resume, the device shell, root WebView navigation, restoration, and completion. It closes the Space on success and retains it for diagnosis on failure. It writes a screenshot to `/tmp/mearl-ego-provider-smoke.png`. Real pairing remains part of the normal user authorization flow outside this test.

## Publishing

1. Publish the stable Mearl core release first and confirm npm serves it. The selected `@mearl/native-host/page-runtime` artifact must expose `createPageRuntime`, the `CdpTransport` type, and `CDP_PAGE_RUNTIME_ACTIONS`.
2. Once the core packages are available, pin the Mearl dependencies in `package.json` to the same published release and regenerate `pnpm-lock.yaml`. Use `MEARL_EGO_NATIVE_HOST_PACKAGE` for local release candidates before the core release.
3. In a fresh checkout, install with the frozen lockfile and build, type-check, and test with the registry dependency. Verify that `get_capabilities` advertises capture actions and run the isolated Space control test before publishing the Ego Provider.

Commit each stable major or minor version bump (`X.Y.0`) separately as `chore: v<version>`. Match the version in `package.json`. Include patch and beta version bumps in the corresponding change commit. The candidate includes any related lockfile changes and bilingual `changelogs/v<version>.md` release notes.

After the exact candidate on `main` passes CI, run **Publish to npm** in GitHub Actions with the version without its leading `v`. The default run verifies and stores the archive. Select `publish` to publish that archive using npm trusted publishing (OIDC) and create a GitHub Release. The `npm` environment permits only `main`. Stable releases use npm `latest`; beta releases use npm `beta` and a GitHub prerelease.

After a publication failure, rerun only the failed publish job to reuse the verified artifact. An existing npm version is skipped only when its integrity matches; existing GitHub assets are verified, never overwritten. Stop and inspect the state if artifacts expire or contents conflict.

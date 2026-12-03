# Development and publishing

[简体中文](development.md) | English

[Back to README](../README.en.md)

## Build and install locally

Run `pnpm install --frozen-lockfile --ignore-scripts` to install build dependencies. The Provider worker bundles `@mearl/native-host/page-runtime`. To build against an unpublished SDK, build the core checkout and run `pnpm --filter @mearl/native-host pack --pack-destination /tmp`. Then run `MEARL_EGO_NATIVE_HOST_PACKAGE=/absolute/path/to/native-host.tgz pnpm build` in this checkout. The build caches the archive contents for subsequent `pnpm typecheck` and `pnpm test` runs. Use `pnpm build` once the locked SDK exports `page-runtime`. Install and register a local build with `npx @mearl/setup provider install '@mearl/provider-ego@/absolute/path/to/provider-ego'`.

Ego owns Space authorization and handoff. Pages in the same Space share Ego's native CDP transport, and the page runtime manages a dedicated CDP session per target. Handoff suspends page actions and capture. The Provider reads its capture actions from `CDP_PAGE_CAPTURE_ACTIONS`.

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

1. Publish the stable Mearl core release containing `@mearl/native-host/page-runtime` first. Confirm npm serves the stable artifact and that it exposes `createPageRuntime`, the `CdpTransport` type, and `CDP_PAGE_CAPTURE_ACTIONS`. The removal of a public subpath makes this a breaking API change.
2. Once the core package is available, update Ego's `devDependencies["@mearl/native-host"]` in `package.json` and regenerate `pnpm-lock.yaml` with `pnpm add -D -E @mearl/native-host@<published-stable-version> --ignore-scripts`. This migration uses the existing `@mearl/provider`, `@mearl/browser-core`, and `@mearl/preset` dependencies. Use `MEARL_EGO_NATIVE_HOST_PACKAGE` for local release candidates before the core release.
3. In a fresh checkout, install with the frozen lockfile and build, type-check, and test with the registry dependency. Verify that `get_capabilities` advertises capture actions and run the isolated Space control test before publishing the Ego Provider.

Commit the version, lockfile and bilingual `changelogs/v<version>` files, then run **Publish** in GitHub Actions on `main`. The workflow builds, tests and stores the package before publishing to npm and GitHub Releases using npm trusted publishing (OIDC). The `npm` environment permits only `main`, with no long-lived npm token. Disable the `publish` option to validate and produce an artifact only.

After a publication failure, rerun only the failed publish job to reuse the verified artifact. An existing npm version is skipped only when its integrity matches; existing GitHub assets are verified, never overwritten. Stop and inspect the state if artifacts expire or contents conflict.

# Ego Lite Provider

[![Mearl GitHub Stars](https://img.shields.io/github/stars/mearlhq/mearl?style=social&label=Mearl)](https://github.com/mearlhq/mearl)
[![npm](https://img.shields.io/npm/v/@mearl/provider-ego?color=2563eb)](https://www.npmjs.com/package/@mearl/provider-ego)
[![CI](https://github.com/mearlhq/provider-ego/actions/workflows/ci.yml/badge.svg)](https://github.com/mearlhq/provider-ego/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/mearlhq/provider-ego?color=64748b)](LICENSE)

[简体中文](README.md) · [English](README.en.md) · [Mearl](https://github.com/mearlhq/mearl/blob/main/README.en.md) · [Installation](https://mearlhq.github.io/mearl/en/installation.html)

Official Ego Lite provider for [Mearl](https://github.com/mearlhq/mearl). Bind a Mearl session to an Ego Space. Ego's native channel manages the Space. An enabled Mearl extension can execute page actions when it matches the same Space.

Supports navigation, snapshots, clicks, typing, JavaScript, screenshots and uploads, plus device and installed App emulation through standard Mearl commands.

## Get started

Requires **Node.js ≥ 22.23.4**, **Mearl ≥ 3.5.1**, and completed Ego Lite onboarding with an available `ego-browser`. Windows path resolution has unit tests but no real-device validation yet. Ego Lite does not currently support Linux.

Install the Provider (also installs the companion routing Skill `mearl-ego-router` so Agents prefer Mearl over calling `ego-browser` directly; pass `--skip-skill` to skip), start Ego Lite, and use its browser ID to create a task session.

```bash
npx @mearl/setup provider install @mearl/provider-ego
mearl browser_list
mearl session_manage --browser '<browserId>' --payload '{"operation":"new","providerOptions":{"name":"My task"}}'
```

When the Mearl extension is also installed in Ego Lite, `mearl browser_list` shows two `EgoLite` entries (`transport: "extension"` and `transport: "provider"`). Use the `browserId` where `provider.id === "ego"` and `transport === "provider"` to create a Space session, not `defaultBrowserId` or the extension entry.

Save the returned `sessionId`. The `session.task.pageTransport` field shows the page execution route.

```bash
mearl tab_open --session '<sessionId>' --payload '{"url":"https://example.com","reuse":"never"}'
mearl tab_list --session '<sessionId>'
mearl page_snapshot --session '<sessionId>' --payload '{"tabId":1}'
```

Replace `tabId: 1` with the actual returned page ID. Verify action results through snapshots or page state.

Use `providerOptions.spaceId` instead of `name` to attach an existing Agent-owned Space. Run `mearl ego` for Provider guidance or `mearl session_manage --help` to check session parameters.

For direct control without creating a task session, use `browser_manage launch` with `providerOptions.name` to create a Space, or `browser_manage attach` with `providerOptions.spaceId` to connect to an existing Agent-owned Space. `detach` disconnects and leaves the Space and its pages open.

## Hand off and finish

Use `handoff` for user interaction. Call `resume` only after the user explicitly returns control:

```bash
mearl session_manage --session '<sessionId>' --payload '{"operation":"handoff"}'
mearl session_manage --session '<sessionId>' --payload '{"operation":"resume"}'
```

Use `end` to finish the session. Pages created by the session close by default. Pass their actual IDs to retain results.

```bash
mearl session_manage --session '<sessionId>' --payload '{"operation":"end","keepTabIds":[1,2]}'
```

Ego protects user pages. Clear emulation explicitly before ending if retained pages should return to ordinary browsing.

## Device and App emulation

```bash
mearl set_device_emulation --session '<sessionId>' --payload '{"tabId":1,"enabled":true,"preset":"iphone-17-pro"}'
mearl get_capabilities --session '<sessionId>'
mearl set_app_profile --session '<sessionId>' --payload '{"tabId":1,"enabled":true,"profile":"<installed-app-id>"}'
```

Set and clear device and App independently. App definitions come from locally installed capabilities; setting or clearing an App reloads the page. Device shells and root WebViews are supported. Real authorization requires user approval. Check `get_capabilities` for request and console capture support.

Connection loss and timeouts never replay operations automatically. Restart the Provider, reattach by Space ID, and verify page and emulation state first. See the [usage guide](https://github.com/mearlhq/provider-ego/blob/main/docs/usage.en.md) for platform paths, extension coexistence, emulation behavior and recovery limits.

## Development and publishing

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm test
pnpm build
```

The Provider worker bundles PageRuntime. See the [development guide](https://github.com/mearlhq/provider-ego/blob/main/docs/development.en.md) for the SDK used in local builds, real-browser validation and publishing.

Source is licensed under [Apache-2.0](LICENSE).

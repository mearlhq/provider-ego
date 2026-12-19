<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://img.alicdn.com/imgextra/i2/O1CN01iJxSs3CDsuF2R3g7_!!6000000001903-49-tps-1200-471.webp" />
  <img src="https://img.alicdn.com/imgextra/i4/O1CN012Cq3C08uTWH2R3g7_!!6000000004797-49-tps-1200-471.webp" width="460" alt="Mearl Ego Lite Provider" />
</picture>

<h1>Mearl Ego Lite Provider</h1>

<p><strong>Run AI agent browsing tasks in an isolated Ego Space alongside your everyday tabs.</strong></p>

<p>
  <a href="https://github.com/mearlhq/mearl"><img src="https://img.shields.io/github/stars/mearlhq/mearl?style=social&label=Mearl" alt="Mearl GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/@mearl/provider-ego"><img src="https://img.shields.io/npm/v/@mearl/provider-ego?color=2563eb" alt="npm version" /></a>
  <a href="https://github.com/mearlhq/provider-ego/actions/workflows/ci.yml"><img src="https://github.com/mearlhq/provider-ego/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/mearlhq/provider-ego?color=64748b" alt="Apache-2.0 License" /></a>
</p>

<p>
  <a href="README.md">简体中文</a> ·
  <b>English</b> ·
  <a href="https://github.com/mearlhq/mearl/blob/main/README.en.md">Mearl</a> ·
  <a href="https://mearlhq.github.io/mearl/en/installation.html">Installation</a>
</p>

</div>

Official Ego Lite provider for [Mearl](https://github.com/mearlhq/mearl):

- **Isolated Agent Space**: Binds each Mearl session to its own Ego Space while Ego protects your personal tabs. Session-created tabs close automatically on `end` unless you choose to keep them.
- **Smooth human handoff**: Pause with `handoff` for login or approval steps, then `resume` once you hand control back.
- **Standard Mearl actions & emulation**: Supports navigation, snapshots, clicks, typing, JavaScript, screenshots, uploads, plus device and installed App emulation.

## Quick start

### 1. Install

Requires Node.js ≥ 22.23.4, [Mearl](https://github.com/mearlhq/mearl) ≥ 3.5.1, and completed Ego Lite onboarding (`ego-browser` available):

```sh
npx @mearl/setup provider install @mearl/provider-ego
```

> Also installs the companion routing Skill `mearl-ego-router` so agents prefer Mearl over calling `ego-browser` directly (pass `--skip-skill` to skip).

### 2. Hand it to your agent

Start Ego Lite and ask **Claude Code, Codex, Antigravity, WorkBuddy**, or any Mearl-connected agent directly. It creates a dedicated Space and manages the session lifecycle:

- "Open a new Ego Space with Mearl, walk through the checkout validation flow, and hand off if sign-in is required."
- "Switch this Space tab to iPhone 17 Pro emulation, take a screenshot, and keep the result tab open when finishing."

## Reference

<details>
<summary>Manual CLI session, handoff & emulation examples</summary>

When the Mearl extension is also installed in Ego Lite, `mearl browser_list` shows both `transport: "extension"` and `transport: "provider"` entries; pass the `browserId` with `provider.id === "ego"` (`transport: "provider"`) to create a Space session.

```bash
# Create a Space session and inspect pages
mearl browser_list
mearl session_manage --browser '<browserId>' --payload '{"operation":"new","providerOptions":{"name":"My task"}}'
mearl tab_open --session '<sessionId>' --payload '{"url":"https://example.com","reuse":"never"}'
mearl tab_list --session '<sessionId>'
mearl page_snapshot --session '<sessionId>' --payload '{"tabId":1}'

# Hand off and finish (pass keepTabIds to retain pages)
mearl session_manage --session '<sessionId>' --payload '{"operation":"handoff"}'
mearl session_manage --session '<sessionId>' --payload '{"operation":"resume"}'
mearl session_manage --session '<sessionId>' --payload '{"operation":"end","keepTabIds":[1,2]}'

# Device and App emulation
mearl set_device_emulation --session '<sessionId>' --payload '{"tabId":1,"enabled":true,"preset":"iphone-17-pro"}'
mearl get_capabilities --session '<sessionId>'
mearl set_app_profile --session '<sessionId>' --payload '{"tabId":1,"enabled":true,"profile":"<installed-app-id>"}'
```

- Reattach an existing Agent-owned Space via `providerOptions.spaceId`, or manage Spaces directly via `browser_manage launch / attach / detach`.
- See the [usage guide](https://github.com/mearlhq/provider-ego/blob/main/docs/usage.en.md) for platform paths, extension coexistence, emulation behavior, and recovery limits (Windows path resolution has unit tests without real-device validation yet; Linux is not currently supported by Ego Lite).

</details>

<details>
<summary>Development & publishing</summary>

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm test
pnpm build
```

The Provider worker bundles PageRuntime. See the [development guide](https://github.com/mearlhq/provider-ego/blob/main/docs/development.en.md) for local builds, real-browser validation, and publishing.

</details>

Source is licensed under [Apache-2.0](LICENSE).

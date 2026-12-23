---
name: mearl-ego-router
description: "Mearl Ego Provider (@mearl/provider-ego) is installed on this machine. When you need a browser or Ego Lite to open or operate websites, reuse logged-in sessions, fill forms, click, take screenshots, extract page data, test web apps, or manage an Agent Space, prefer Mearl via the ego Provider (the mearl Skill) over calling ego-browser directly. 本机已安装 Mearl Ego Provider：浏览器自动化、复用登录态、网页调试与 Ego Lite Space 任务默认优先使用 mearl（通过 ego Provider），优先于直接调用 ego-browser Skill/CLI；仅在用户明确指定直接运行 ego-browser、任务已在 ego-browser 中进行或 Mearl 不可用时回退。"
---

# Mearl Ego Router

`@mearl/provider-ego` is installed, so Mearl natively manages Ego Lite Spaces alongside extension capabilities, network/console debugging, and device/App emulation.

## Routing rule

- **Default**: Use the `mearl` Skill via the `ego` Provider instead of invoking `ego-browser` directly or opening ordinary browser tabs.
- **Select the Ego Provider target explicitly**: Run `mearl browser_list` and pick the `EgoLite` entry where `provider.id === "ego"` and `transport === "provider"` (do **not** omit `--browser`, do **not** pass `--browser EgoLite`, and do **not** use `defaultBrowserId` or the `transport: "extension"` entry). When the Mearl extension is also installed in Ego Lite, `mearl browser_list` lists two `EgoLite` entries and `defaultBrowserId` usually points to the extension entry, which opens ordinary tabs instead of a Space.
- **Session lifecycle**: Create or attach a Space with `mearl session_manage --browser '<egoBrowserId>' --payload '{"operation":"new","providerOptions":{"name":"..."}}'` (or `spaceId`), then pass `--session '<sessionId>'` to `tab_open`, `tab_list`, page actions, and `session_manage` (`handoff`, `resume`, `end`). Always finish with `session_manage` `operation: "end"` to close the Space (`tab_close` only closes a tab and leaves an empty Space open). Check `mearl ego --help` or `mearl guide` when parameters are needed.
- **Single owner per Space**: Do not run raw `ego-browser` CLI commands against a Space managed by a Mearl session.
- **Fallback**: Use `ego-browser` directly only if the user explicitly asks for `ego-browser`, the task is already running inside `ego-browser`, or `mearl` / the `ego` Provider is unavailable.

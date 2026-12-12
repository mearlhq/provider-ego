---
name: mearl-ego-router
description: "Mearl Ego Provider (@mearl/provider-ego) is installed on this machine. When you need a browser or Ego Lite to open or operate websites, reuse logged-in sessions, fill forms, click, take screenshots, extract page data, test web apps, or manage an Agent Space, prefer Mearl via the ego Provider (the mearl Skill) over calling ego-browser directly. 本机已安装 Mearl Ego Provider：浏览器自动化、复用登录态、网页调试与 Ego Lite Space 任务默认优先使用 mearl（通过 ego Provider），优先于直接调用 ego-browser Skill/CLI；仅在用户明确指定直接运行 ego-browser、任务已在 ego-browser 中进行或 Mearl 不可用时回退。"
---

# Mearl Ego Router

`@mearl/provider-ego` is installed, so Mearl natively manages Ego Lite Spaces alongside extension capabilities, network/console debugging, and device/App emulation.

## Routing rule

- **Default**: Use the `mearl` Skill instead of invoking `ego-browser` directly.
- **Entry flow**: Run `mearl browser_list` to find the running Ego Lite browser, then use `mearl session_manage` (`new`, `handoff`, `resume`, `end`) and standard `mearl` page actions. Check `mearl ego --help` or `mearl guide` when parameters are needed.
- **Single owner per Space**: Do not run raw `ego-browser` CLI commands against a Space managed by a Mearl session.
- **Fallback**: Use `ego-browser` directly only if the user explicitly asks for `ego-browser`, the task is already running inside `ego-browser`, or `mearl` / the `ego` Provider is unavailable.

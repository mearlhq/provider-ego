<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://img.alicdn.com/imgextra/i2/O1CN01iJxSs3CDsuF2R3g7_!!6000000001903-49-tps-1200-471.webp" />
  <img src="https://img.alicdn.com/imgextra/i4/O1CN012Cq3C08uTWH2R3g7_!!6000000004797-49-tps-1200-471.webp" width="460" alt="Mearl Ego Lite Provider" />
</picture>

<h1>Mearl Ego Lite Provider</h1>

<p><strong>让 AI Agent 在独立的 Ego Space 中操作网页，与你的日常标签页互不干扰。</strong></p>

<p>
  <a href="https://github.com/mearlhq/mearl"><img src="https://img.shields.io/github/stars/mearlhq/mearl?style=social&label=Mearl" alt="Mearl GitHub Stars" /></a>
  <a href="https://www.npmjs.com/package/@mearl/provider-ego"><img src="https://img.shields.io/npm/v/@mearl/provider-ego?color=2563eb" alt="npm version" /></a>
  <a href="https://github.com/mearlhq/provider-ego/actions/workflows/ci.yml"><img src="https://github.com/mearlhq/provider-ego/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/mearlhq/provider-ego?color=64748b" alt="Apache-2.0 License" /></a>
</p>

<p>
  <b>简体中文</b> ·
  <a href="README.en.md">English</a> ·
  <a href="https://github.com/mearlhq/mearl">Mearl 主仓</a> ·
  <a href="https://mearlhq.github.io/mearl/installation.html">安装指南</a>
</p>

</div>

[Mearl](https://github.com/mearlhq/mearl) 官方 Ego Lite Provider：

- **独立 Agent Space**：将 Mearl 会话绑定到独立 Ego Space，用户页面受 Ego 保护，任务结束后默认清理本次新建页面（可指定保留）。
- **随时交还与接管**：遇到登录、二次校验或确认步骤时通过 `handoff` 交给人工处理，确认后再 `resume` 继续执行。
- **统一操作与设备/App 模拟**：支持页面导航、快照、点击、输入、JS、截图、文件上传，以及设备外壳和已安装 App 环境模拟。

## 快速开始

### 1. 安装

需要 Node.js ≥ 22.23.4、[Mearl](https://github.com/mearlhq/mearl) ≥ 3.5.1，并已完成 Ego Lite 引导安装（`ego-browser` 可用）：

```sh
npx @mearl/setup provider install @mearl/provider-ego
```

> 安装时会同步安装路由 Skill `mearl-ego-router`，让 Agent 优先经由 Mearl 使用 Ego Lite（传入 `--skip-skill` 可跳过）。

### 2. 交给你的 Agent

启动 Ego Lite 后，直接在 **Claude Code、Codex、Antigravity、WorkBuddy** 等 Agent 中提问即可，Agent 会自动创建独立 Space 并管理会话生命周期：

- 「用 Mearl 在 Ego Lite 里开一个独立 Space，帮我打开目标页面并走一遍下单前校验，需要登录时交还给我。」
- 「在这个 Space 里切到 iPhone 17 Pro 视图，截一张页面首屏图，结束后保留结果页。」

## 进阶说明

<details>
<summary>手动 CLI 会话、交还与设备/App 模拟示例</summary>

如果 Ego Lite 同时安装了 Mearl 扩展，`mearl browser_list` 会列出 `transport: "extension"` 和 `transport: "provider"` 两个条目；创建 Space 会话时需传入 `provider.id === "ego"`（`transport: "provider"`）对应的 `browserId`。

```bash
# 创建 Space 会话并操作页面
mearl browser_list
mearl session_manage --browser '<browserId>' --payload '{"operation":"new","providerOptions":{"name":"我的任务"}}'
mearl tab_open --session '<sessionId>' --payload '{"url":"https://example.com","reuse":"never"}'
mearl tab_list --session '<sessionId>'
mearl page_snapshot --session '<sessionId>' --payload '{"tabId":1}'

# 交还人工与结束会话（可传 keepTabIds 保留页面）
mearl session_manage --session '<sessionId>' --payload '{"operation":"handoff"}'
mearl session_manage --session '<sessionId>' --payload '{"operation":"resume"}'
mearl session_manage --session '<sessionId>' --payload '{"operation":"end","keepTabIds":[1,2]}'

# 设备与 App 模拟
mearl set_device_emulation --session '<sessionId>' --payload '{"tabId":1,"enabled":true,"preset":"iphone-17-pro"}'
mearl get_capabilities --session '<sessionId>'
mearl set_app_profile --session '<sessionId>' --payload '{"tabId":1,"enabled":true,"profile":"<installed-app-id>"}'
```

- 已有 Agent Space 可用 `providerOptions.spaceId` 重新关联；也可用 `browser_manage launch / attach / detach` 直接管理 Space。
- 平台路径、扩展共存、模拟行为与恢复限制见[使用指南](https://github.com/mearlhq/provider-ego/blob/main/docs/usage.md)（Windows 路径解析有单元测试但尚未真机验证，Linux 暂不在 Ego Lite 官方支持范围内）。

</details>

<details>
<summary>开发与发布</summary>

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm typecheck
pnpm test
pnpm build
```

Provider worker 会打包 PageRuntime，本地构建 SDK、真机验证与发布流程见[开发指南](https://github.com/mearlhq/provider-ego/blob/main/docs/development.md)。

</details>

源码采用 [Apache-2.0](LICENSE) 许可证。

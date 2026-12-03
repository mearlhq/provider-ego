# 开发与发布

简体中文 | [English](development.en.md)

[返回 README](../README.md)

## 本地构建与安装

执行 `pnpm install --frozen-lockfile --ignore-scripts` 安装构建依赖。Provider worker 会打包 `@mearl/native-host/page-runtime`。用尚未发布的 SDK 构建时，在核心检出完成构建后运行 `pnpm --filter @mearl/native-host pack --pack-destination /tmp`，然后在此仓库运行 `MEARL_EGO_NATIVE_HOST_PACKAGE=/absolute/path/to/native-host.tgz pnpm build`。构建会缓存 tarball 内容，后续 `pnpm typecheck` 和 `pnpm test` 会使用同一份 SDK。锁定的 SDK 导出 `page-runtime` 后可直接运行 `pnpm build`。用 `npx @mearl/setup provider install '@mearl/provider-ego@/absolute/path/to/provider-ego'` 安装并注册本地成品。

Ego 负责 Space 归属、授权与交接，同一个 Space 内的页面共用 Ego 原生 CDP 传输。页面 runtime 为目标管理独立 CDP session，交还 Space 时暂停页面动作及采集。Provider 从 `CDP_PAGE_CAPTURE_ACTIONS` 读取采集能力。

## 验证

```bash
pnpm typecheck
pnpm test
pnpm build
node scripts/control-smoke.mjs

MEARL_EGO_TEST_APP=example-app \
MEARL_EGO_TEST_RUNTIME='typeof ExampleBridge === "object"' \
MEARL_EGO_TEST_UA='ExampleApp/' node scripts/live-smoke.mjs
```

`control-smoke.mjs` 使用本机回环页面和两个新建测试 Space。它验证进行中的页面动作在交接时取消、撤权后写入失败、重新接管恢复操作，以及相同数字标签 ID 的另一个 Space 保持独立的页面与采集租约。结束时关闭它创建的测试 Space。

`live-smoke.mjs` 需要本机已安装 App 能力。将示例环境变量替换为其 ID、用于判断页面桥是否存在的布尔表达式和 UA 特征子串。表达式应在清除 App 后返回 false。脚本创建专用 Space，验证输入、点击、接管阻断、交还、设备外壳、根 WebView 跨导航保持、清除与收尾。成功后关闭测试 Space，失败时保留该 Space 便于诊断。截图输出 `/tmp/mearl-ego-provider-smoke.png`。真实扫码授权由用户按常规流程处理，脚本不发起扫码。

## 发布

1. 先发布包含 `@mearl/native-host/page-runtime` 的 Mearl 核心正式版。确认 npm 公共 registry 可获取该正式版，且该版本制品导出 `createPageRuntime`、`CdpTransport` 类型与 `CDP_PAGE_CAPTURE_ACTIONS`。核心移除了公开子路径，应按破坏性 API 变更发布。
2. 核心包可获取后，在 Ego 更新 `package.json` 的 `devDependencies["@mearl/native-host"]` 和 `pnpm-lock.yaml`。运行 `pnpm add -D -E @mearl/native-host@<已发布正式版本> --ignore-scripts`，由 pnpm 更新锁文件。此迁移沿用现有的 `@mearl/provider`、`@mearl/browser-core` 和 `@mearl/preset` 依赖。发布前本地候选 tarball 仅通过 `MEARL_EGO_NATIVE_HOST_PACKAGE` 接入。
3. 用全新检出和冻结锁文件安装依赖，直接用 registry 依赖运行构建、类型检查和测试。验证 `get_capabilities` 中的采集动作和隔离 Space 控制测试，再发布 Ego Provider。

提交版本、锁文件与双语 `changelogs/v<version>` 后，在 `main` 运行 GitHub Actions 的 **Publish**。流程先构建、测试并保存安装包，再通过 npm 可信发布（OIDC）发布到 npm 和 GitHub Release；`npm` 环境仅允许 `main` 部署，无需长期 npm Token。取消 `publish` 选项可只验证并生成制品。

发布失败时只重跑失败的发布 job，复用已验证制品。同版本 npm 包须完整性一致才会跳过；已有 GitHub 附件只校验、不覆盖。制品过期或内容冲突时停止并核对状态。

# 发布流程（npm Trusted Publishing / OIDC）

本项目通过 GitHub Actions 的 npm Trusted Publishing（OIDC）发布，不使用 `NPM_TOKEN` 或 `NODE_AUTH_TOKEN`。工作流文件为 `.github/workflows/release.yml`，仅由 `v*` tag push 触发，不监听分支 push。

## 前置配置（npmjs.com，仅首次）

在 npm 包 `@cao-mei-you-ren/postlight_parser` 的 Settings → Trusted Publisher → GitHub Actions 添加：

- Organization or user：`CaoMeiYouRen`
- Repository：`parser`
- Workflow filename：`release.yml`（只填文件名，必须与 `.github/workflows/release.yml` 一致）
- Environment name：留空（workflow 未使用 GitHub Environment）
- Allowed actions：如面板提供该选项，允许直接 `npm publish`（以及按需要的 dist-tag 管理）；provenance 由 trusted publishing 自动生成

前置要求：GitHub 仓库为 public；支持 Trusted Publishing 的环境需要 Node.js >= 22.14、npm CLI >= 11.5.1（workflow 使用 Node.js 24 与 pnpm 11）。

## 发布步骤

1. 确认工作区干净，更新 `package.json` 的 `version` 至高于 npm 已发布版本的唯一版本。由于依赖修复将运行时要求提升到 Node.js >= 20.19.0，发布前需确认大版本 / 预发布策略；不要在未确认时打正式 tag。
2. 本地验证：`pnpm install --frozen-lockfile && pnpm run lint:ci && pnpm run build && pnpm run smoke:build && pnpm test:node`。
3. 提交版本变更，创建并推送 tag：`git tag vX.Y.Z && git push origin vX.Y.Z`（tag 需与 package.json version 对应）。
4. `.github/workflows/release.yml` 在 tag push 后运行 lint、构建、构建冒烟与测试，并执行 `npm publish --provenance --access public`。发布后检查 GitHub Actions 日志与 npm provenance 信息。

不要在 workflow 中添加 `NPM_TOKEN` / `NODE_AUTH_TOKEN`；trusted publisher 的 `id-token: write` 权限提供短期 OIDC 凭据。

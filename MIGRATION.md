# 迁移说明（第三阶段标准化）

本阶段将项目从旧 CircleCI / Rollup / Browserify / Karma / TSLint 时代工具链迁移到当前标准方案，发布前请阅读并确认影响：

## 运行时与工具链

- Node.js 最低要求提升至 `>= 26.13.0`（`.nvmrc` = `26.13.1`），与 `semantic-release@26`、`tsdown@0.23`、`@lint-md/cli@3`、`eslint@10` 等工具链一致；GitHub Actions CI / Release 均固定 Node `26.13.1`。
- 仍保留不重写解析架构：构建由 `tsdown` 完成，输出 `dist/mercury.cjs`、`dist/mercury.mjs`、`dist/mercury.d.ts`、`dist/mercury.d.mts` 与 sourcemap；`package.json` 的 exports/main/types 已同步。

## 移除的旧能力

- 移除 Karma / Browserify / Rollup / Web 浏览器构建、`src/shims/`、`browser` 字段与 `jquery` 可选依赖/peer；包现在只支持 Node.js。需要浏览器端解析的历史用户请继续使用旧版本或自行打包。
- 移除旧 CircleCI 配置与配套脚本（PR 预览、旧 fixture 生成/更新、旧自定义 parser generator 等）；CI 统一使用 `.github/workflows/ci.yml`。
- 移除 Prettier / remark 旧配置，统一使用 ESLint 10 + `eslint-config-cmyr`（flat config）与 `@lint-md/cli`；测试框架经评估保留 Jest 30（Vitest 5 迁移后续规划）。

## 发布流程

- 发布由 `.github/workflows/release.yml` 在 `main` / `beta` 分支上**仅通过人工 `workflow_dispatch`（需勾选 `confirm_release` 并完成发布前 git log 审计）**调用 `semantic-release`，使用 npm Trusted Publishing (OIDC)，不依赖 `NPM_TOKEN`；push `main` / `beta` 只触发 CI；需要配置 npmjs.com Trusted Publisher 与配置了 required reviewers/protection 的 GitHub Environment `npm`。
- `main` 发布前 workflow 校验已有 `v*` 基线 tag 且不低于 npm 当前 `latest`，避免无 tag 时发布 `1.0.0`。首次启用前必须由项目所有者确认基线 tag（建议 `v3.0.3`）及 major/beta 版本策略，详情见 [RELEASE.md](./RELEASE.md)。

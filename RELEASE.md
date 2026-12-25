# 发布流程（semantic-release + npm Trusted Publishing / OIDC）

本项目通过 GitHub Actions 运行 `semantic-release`，并使用 npm Trusted Publishing（OIDC）发布，不使用 `NPM_TOKEN` 或 `NODE_AUTH_TOKEN`。工作流文件为 `.github/workflows/release.yml`，**仅支持在 `main` 或 `beta` 分支上通过 `workflow_dispatch` 手动触发**（需显式勾选 `confirm_release` 输入；push `main`/`beta` 只触发 CI，不自动运行 Release），并保留 GitHub Environment `npm` 作为可配置审批点；`semantic-release` 负责版本计算、CHANGELOG、Git tag / GitHub Release 与 npm 发布。`main` 发布前会强制校验已有 `v*` 基线 tag 且不低于 npm 当前 `latest`。

## 人工确认与发布前审计（强制）

- 任何 release 触发（包括但不限于 push `main`/`beta`、打 tag、`workflow_dispatch`、`semantic-release`、`npm publish` 等）前，必须取得用户明确人工确认；未获确认不得触发。仓库侧 Release 工作流仅允许人工 `workflow_dispatch`，手动触发时必须勾选 `confirm_release` 并确认 CI 已通过。
- 正式推送/触发 release 前必须完成 `git log` 审计（提交范围、breaking 标记与 `Breaking-Review:` 来源、真实破坏面、迁移文档、预计版本与风险），并将审计结果交用户确认；审计记录归档在 `docs/audits/`。Release 工作流会执行 `node scripts/release-audit.mjs --branch <branch>` 生成本地可复算的审计结果；脚本不会自动批准发布，缺失 `Breaking-Review:` 的破坏性提交会直接失败。
- 破坏性变更（header `!` 或 footer `BREAKING CHANGE:`）提交/发布前必须取得项目所有者/用户人工确认；`Breaking-Review:` 是人工确认记录，AI 不得自行填写、代写或补造。未获确认的破坏性变更不得提交或发布。
- 本地可复算审计示例：`node scripts/release-audit.mjs --branch beta`；输出包含相对上一 tag 的提交范围、标记与来源核查、预期版本、迁移/发布说明要点及风险。

## 前置配置（npmjs.com，仅首次）

在 npm 包 `@cao-mei-you-ren/postlight_parser` 的 Settings → Trusted Publisher → GitHub Actions 添加：

- Organization or user：`CaoMeiYouRen`
- Repository：`parser`
- Workflow filename：`release.yml`（只填文件名，必须与 `.github/workflows/release.yml` 一致）
- Environment name：`npm`（workflow 使用 `environment: npm`；需在 GitHub 仓库 Settings → Environments 创建/配置 `npm` 并设置 required reviewers / 保护规则后才会自动暂停等待审批）
- Allowed actions：如面板提供该选项，允许直接 `npm publish`（以及按需要的 dist-tag 管理）；provenance 由 trusted publishing 自动生成

前置要求：GitHub 仓库为 public；支持 Trusted Publishing 的环境要求 Node.js >= 22.14、npm CLI >= 11.5.1；本仓库工具链与 workflow 使用 Node.js 26.13.1（`package.json` engines `>= 26.13.0`；`publishConfig.provenance` 与 `@semantic-release/npm` 14.x 的 OIDC 路径已配置）。

## GitHub Environment 与 npm Trusted Publisher 现状（需用户处理）

- GitHub Environment `npm` 当前 `protection_rules=[]`、无 required reviewers，**不会**自动暂停等待人工审批；仓库侧的人工确认依赖 `workflow_dispatch` + `confirm_release` 输入及发布前审计，但要让 Environment 级保护真正生效，需由用户在 GitHub Settings → Environments → `npm` 配置 required reviewers/protection（或明确授权后由管理员配置）。
- npm Trusted Publisher 当前面板中的 Environment name 为空且锁定，与 workflow 的 `environment: npm` 不一致；如需完全匹配，需用户在 npmjs.com 删除并重建 Trusted Publisher 配置以填写 Environment name `npm`（外部配置不由本仓库修改）。在修复前，npm OIDC 的身份声明可能不匹配并导致发布失败，需先核对。
- push `main`/`beta` 仅触发 `.github/workflows/ci.yml`；不得通过 push、打 tag 或本地 `semantic-release`/`npm publish` 绕过人工确认。

## 分支与默认版本策略

`release.config.mjs` 配置：

- `main`：正式发布（`latest`）
- `beta`：预发布（`prerelease: true`，npm dist-tag `beta`）
- `tagFormat`：沿用 semantic-release 默认 `v${version}`

当前仓库是浅克隆 / 远端尚未有 release tags，而 npm 已有 `3.0.0` ~ `3.0.3`，`package.json` 版本为 `3.0.2`；工具链要求 Node >= 26.13.0（Node 20/22/24 不再受支持）。本地 `semantic-release` dry-run（`npmPublish: false`，仅验证插件加载/提交分析与 release notes）已确认：无 tag 时预测 next release 为 `1.0.0`，**首次启用 semantic-release 前必须由维护者确认版本基线**，否则会发布低于 npm 现有版本或错误的版本：

1. **建议基线方案**：推送当前阶段提交前/后，在远端 `main` 的发布基线提交上创建并推送 `v3.0.3` tag（与 npm 已发布 latest 对齐），使后续提交按 change type 计算 > 3.0.3 的版本；本阶段未创建或推送任何 tag。workflow 的基线校验会在缺失 tag 或 tag 低于 npm latest 时直接失败，阻止误发 `1.0.0`。
2. **预发布优先方案**：先推送 `main` 分支基线并在 `beta` 分支触发 `semantic-release` 预发布（`*-beta.N`）；确认 npm 侧 Trusted Publisher 配置、provenance 与测试后再合并 `main` 做正式发布。
3. **破坏性变更方案**：阶段 1 将 Node 运行时最低要求提升至 `>= 20.19.0`，阶段 3 移除旧浏览器构建/改变发布链路；如按 semver 作为 major 变更处理，需在提交或 release 配置中明确确认 `4.0.0`（或 `4.0.0-beta.1`）策略后再触发。不要在未确认前推送正式分支/tag。

## 发布步骤

1. 在 npmjs.com 完成上面的 Trusted Publisher 配置（含 Environment name 与 workflow 一致）；确认远端仓库为 public，并确认 GitHub Environment `npm` 已配置 required reviewers/protection。
2. 在取得用户明确人工确认并完成发布前 `git log` 审计（见上）后，维护者确认首次版本基线/预发布策略（见上）；经 Review Gate Pass 的代码可先推送到 `main`（正式）或 `beta`（预发布），但 push 只触发 CI，不会自动发布。
3. 等待目标分支 CI 全绿后，由人工在 GitHub Actions 选择 Release workflow、选择 `main` 或 `beta` 分支、勾选 `confirm_release` 并手动运行；workflow 会执行人工确认/分支校验、基线 tag 校验、`scripts/release-audit.mjs` 审计、完整验证，然后进入 Environment `npm` 审批点（配置保护后生效）并执行 `pnpm run release`。
4. 观察 GitHub Actions 日志与 npm provenance；如触发失败，检查 npm Trusted Publisher 的仓库/工作流文件名/环境名与实际 workflow 是否完全一致。

本地验证可运行 `pnpm run release:dry`（不带 OIDC/GitHub 发布权限时可能在后端 auth 检查处停止，此命令不会发布或推送）；本地必须通过 `pnpm run build && pnpm run smoke:build && CI=true pnpm test:node`。

不要在任何 workflow 或仓库文件中加入 `NPM_TOKEN` / `NODE_AUTH_TOKEN`。

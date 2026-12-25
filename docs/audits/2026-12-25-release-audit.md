# Release 前 git log 审计（2026-12-25）

- 审计时间：2026-12-25（本地只读审计，未 push、未打 tag、未触发 workflow/release）
- 审计基线：`v3.0.3`（`51e7d8e`，与 npm `latest=3.0.3` 对齐）、`v4.0.0-beta.1`（`31746cd`）
- 审计目标：`v3.0.3..24ad997`（当前 `origin/beta`）以及 `v4.0.0-beta.1..24ad997`
- 预计版本结论：`main` 为 `4.0.0`（major）；`beta` 从 `v4.0.0-beta.2` 起若无新的 release 触发提交则不再发版（`v4.0.0-beta.1..` 的 patch 已发布为 `4.0.0-beta.2`）
- 强制门禁：任何 release 触发（push `main`/`beta`、打 tag、`workflow_dispatch`、`semantic-release`/`npm publish` 等）前必须取得用户明确人工确认，并将本审计交用户确认。

## 1. 远端与本地现状（只读核对）

| 引用 | 提交 / 对象 | 说明 |
| --- | --- | --- |
| `origin/main` | `51e7d8e` | 未推送本地 `main`；`v3.0.3` 基线提交 |
| `origin/beta` | `24ad997` | 前序任务已推送修复并触发 Release，远端当前为 `4.0.0-beta.2` release commit |
| `v3.0.3` | annotated tag 对象 `5eca372` -> `51e7d8e` | 与 npm latest `3.0.3` 对齐 |
| `v4.0.0-beta.1` | `31746cd` | 前序 beta 预发布（已存在） |
| `v4.0.0-beta.2` | `24ad997` | 前序 beta 预发布（已存在） |
| npm dist-tags | `latest=3.0.3`、`beta=4.0.0-beta.2` | `beta.2` provenance 为 `slsa.dev/provenance/v1` |
| GitHub Release | `v4.0.0-beta.2` | prerelease，非 draft |
| Environment `npm` | `protection_rules=[]` | 无 required reviewers（既有状态，本任务未修改） |

前序任务在本任务取消前已推送 `73dd78c`、`bd11247` 到 `beta`，并触发 CI run `51805882500`（success）与 Release run `51805882469`（success）；远端已生成 `24ad997`、tag `v4.0.0-beta.2` 与 npm beta 包。按用户要求如实记录，不回滚、不 force、不再自动 push。

## 2. 提交清单与 breaking 标记

范围 `v3.0.3..24ad997`（共 13 个提交）：

| 提交 | 主题（type/scope） | !! / BREAKING / Breaking-Review | 真实影响摘要 |
| --- | --- | --- | --- |
| `083c78d` | `fix(deps): 升级 cheerio 与 domutils 修复安全漏洞` | 无 | 升级 cheerio/domutils 并加 override/patch；替换 yarn.lock 为 pnpm-lock；测试工具链与安全回归 |
| `43d9f58` | `chore(build): 现代化构建产物与工具链配置` | 无 | package `exports`/`files`/`publishConfig.provenance` 调整；CLI 产物路径/default 导出修复；文档迁移 pnpm |
| `373a0b2` | `chore(ci): 迁移到 GitHub Actions 与 npm Trusted Publishing` | 无 | 移除 CircleCI（含 NPM_TOKEN 发布）；新增 GitHub Actions CI 与 Release（OIDC/provenance） |
| `e4f5dbc` | `chore(build)!: 迁移到 tsdown 并清理旧浏览器与 CI 链路` | `!` + `BREAKING CHANGE:` + `Breaking-Review: owner 2026-12-25 approved-with-migration` | 真实破坏面：移除浏览器构建、`browser` 字段、`src/shims/`、`jquery` 可选依赖/peer、旧 Rollup/Karma/Browserify 与旧脚本；tsup -> tsdown；包仅支持 Node |
| `b5e82fd` | `chore(release): 迁移到 semantic-release 与 npm OIDC 发布` | 无 | release workflow 从 tag 触发改为 main/beta push 触发 semantic-release；引入 release 配置与文档 |
| `73a992c` | `chore(lint): 迁移 ESLint 10、lint-md 与提交钩子` | 无 | 移除旧 ESLint 5/Airbnb/Prettier/remark 配置；升级 Husky/commitlint；大量 lint 自动修复 |
| `e951e3d` | `fix(build)!: 对齐 Node 26 工具链与 semantic-release 发布保护` | `!` + `BREAKING CHANGE:` + `Breaking-Review: owner 2026-12-25 approved-with-migration` | 真实破坏面：`engines.node` `>=20.19.0` -> `>=26.13.0`；CI/Release 固定 Node 26.13.1；`types` 由 `.d.cts` 改为 `.d.ts` 并输出 ESM `.d.mts`；Release 增加基线 tag 校验与 `environment: npm` |
| `ce04c7f` | `docs: 更新为约定式提交规范说明` | 无 | CONTRIBUTING 提交规范说明 |
| `55a4b5d` | `test: 补充现代化构建、发布与质量迁移回归测试` | 无 | 新增构建/发布/清理/配置回归测试 16 例 |
| `31746cd` | `chore(release): 4.0.0-beta.1 [skip ci]` | 无 | semantic-release-bot：CHANGELOG/package 版本 `4.0.0-beta.1` |
| `73dd78c` | `fix(ci): 迁移 pnpm 11 构建脚本配置` | 无 | pnpm 11 `allowBuilds` 显式忽略 `@parcel/watcher`、`core-js`；修复 `ERR_PNPM_IGNORED_BUILDS` |
| `bd11247` | `docs: 澄清破坏性变更的人工确认要求` | 无 | 明确 AI 不得代写 `Breaking-Review:`；未确认不得提交/发布 |
| `24ad997` | `chore(release): 4.0.0-beta.2 [skip ci]` | 无 | semantic-release-bot：CHANGELOG/package 版本 `4.0.0-beta.2` |

### Breaking-Review 来源核查

- 全范围仅 `e4f5dbc` 与 `e951e3d` 命中 `!`、`BREAKING CHANGE:` 或 `Breaking-Review:`。
- 两者均记录 `Breaking-Review: owner 2026-12-25 approved-with-migration`，commit author/committer 元数据均为 `CaoMeiYouRen <caomeiyouren@qq.com>`。
- 是否由 AI 自填：仅凭 git 元数据无法独立证明该行由人工填写；这两笔提交在本审计会话开始前已存在，本会话未创建或修改其消息。按新规则，正式发布前必须由用户再次确认这两条人工确认记录真实有效；在确认前不得据此触发正式发布。
- 本任务与上一修复任务新增的提交（`73dd78c`、`bd11247` 及后续文档提交）均未包含 `!`、`BREAKING CHANGE:` 或 `Breaking-Review:`。

## 3. 真实破坏面与迁移文档

- `e4f5dbc`：删除 `rollup.config*.js`、`karma.conf.js`、`tsup.config.ts`、`src/shims/`、旧 PR/fixture/generator 脚本；`package.json` 移除 `browser` 字段、`jquery` 依赖/peer、浏览器相关依赖与脚本；构建改为 `tsdown`。依赖浏览器构建或 `jquery`/`src/shims/` 的用户不兼容。
- `e951e3d`：Node 最低版本提升至 `>=26.13.0`；CI 从 Node 20.19/24 矩阵改为固定 `26.13.1`；CJS 类型文件改为 `dist/mercury.d.ts`，ESM 类型为 `dist/mercury.d.mts`；Release 增加基线 tag 校验与 `environment: npm`。Node 20/22/24 用户与直接引用旧 `.d.cts` 路径的消费者受影响。
- 迁移文档：`MIGRATION.md` 在 `e951e3d` 新增，覆盖 Node 版本、tsdown 产物、浏览器移除、旧 CI/脚本移除与发布流程；`RELEASE.md` 覆盖基线策略、OIDC 与环境要求。注意 `e4f5dbc` 已引用 `MIGRATION.md`，文件在后续 `e951e3d` 才落地，但发布 tag `v4.0.0-beta.1`/`v4.0.0-beta.2` 均包含该文件。
- 非破坏性但涉及公共配置的提交：`43d9f58` 调整 `exports`/`files`/CLI 入口，`373a0b2` 与 `b5e82fd` 调整 CI/发布链路；这些未被单独标记 breaking，但最终 major 版本已覆盖其对外影响。

## 4. semantic-release 版本预测

`release.config.mjs`：`main` 为正式发布（`latest`），`beta` 为 `prerelease: true`；commit-analyzer 使用 `conventional-changelog-cmyr-config`，`!`/`BREAKING CHANGE:` 触发 major。

- `main`（基线 `v3.0.3`）：`v3.0.3..24ad997` 含两笔 breaking（`e4f5dbc`、`e951e3d`）=> 若经用户确认后推送 `main`，预计下一个正式版本为 `4.0.0`（npm `latest`，当前仍为 `3.0.3`）。
- `beta`（基线 `v4.0.0-beta.1`）：`73dd78c` 为 `fix(ci)` => 预计 `4.0.0-beta.2`，已由远端 `24ad997` 生成并发布；`bd11247` 为 `docs` 不触发发布。
- `beta`（当前 `v4.0.0-beta.2`）：后续本地仅有 `docs`/审计文档提交，无 `fix`/`feat`/breaking 提交 => semantic-release 预计不生成新版本（跳过发布）；仍需遵守任何 release 触发前人工确认与审计规则。

## 5. 发布说明要点与风险

发布说明要点：

- Breaking：Node.js 最低要求 `>=26.13.0`；移除浏览器端构建、`browser` 字段、`src/shims/`、`jquery` 可选依赖与旧浏览器/CI 脚本；构建迁移到 tsdown。
- Bug Fixes：升级 cheerio/domutils 修复安全漏洞；对齐 Node 26 工具链与语义化发布保护；迁移 pnpm 11 构建脚本配置修复 CI。
- 发布流程：semantic-release + npm Trusted Publishing OIDC/provenance，无 `NPM_TOKEN`。

风险与待确认：

1. `e4f5dbc`、`e951e3d` 的 `Breaking-Review: owner 2026-12-25 approved-with-migration` 只能从提交记录看到，无法由审计独立验证是否人工真实确认；正式发布前必须由用户明确确认。
2. GitHub Environment `npm` 当前 `protection_rules=[]`（无 required reviewers），workflow 仍会在 push `main`/`beta` 时自动进入 release 流程；代码层无法替代人工确认，必须依赖本规则与用户把关。
3. 非破坏性 `chore(build/release/ci)` 提交实际调整了包导出与发布链路，虽被最终 major 覆盖，正式发布说明应明确迁移影响。
4. 本审计只读，未 push、未打 tag、未触发 workflow/release、未修改 Environment 保护或 workflow 门禁。

## 6. 证据

- `git log --reverse --format='...' v3.0.3..HEAD`：13 个提交、完整 body、author/committer 与时间。
- `git show --stat --summary e4f5dbc e951e3d 43d9f58 373a0b2 b5e82fd 73a992c 55a4b5d 73dd78c bd11247`：变更文件与真实破坏面。
- `git ls-remote ...`：`origin/main=51e7d8e`、`origin/beta=24ad997`、tags `v3.0.3`/`v4.0.0-beta.1`/`v4.0.0-beta.2`。
- `npm view @cao-mei-you-ren/postlight_parser dist-tags`：`latest=3.0.3`、`beta=4.0.0-beta.2`；`@4.0.0-beta.2 dist.attestations` 为 `https://slsa.dev/provenance/v1`。
- `gh run list`：CI `51805882500` success、Release `51805882469` success；`gh release view v4.0.0-beta.2`：prerelease=true。
- `gh api repos/CaoMeiYouRen/parser/environments`：`npm` `protection_rules=[]`。
- 本地验证（当前本地 `24ad997` + 文档/审计改动）：
  - `pnpm install --frozen-lockfile`（不带 `--ignore-scripts`）：工作区与干净临时目录（`git archive HEAD` + 当前文档改动）均通过；`pnpm ignored-builds` 仅显式忽略 `@parcel/watcher`、`core-js`，自动忽略为 `None`。
  - `pnpm run lint:ci`：通过。
  - `pnpm run build`：通过。
  - `pnpm run smoke:build`：通过。
  - `CI=true pnpm test:node`：233 suites / 1301 tests 全部通过。
  - `pnpm exec lint-md docs/audits/2026-12-25-release-audit.md`：通过。

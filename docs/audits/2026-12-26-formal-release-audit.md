# 正式发布前全量 git log 审计（2026-12-26）

- 审计时间：2026-12-26
- 审计授权：用户 2026-12-26 明确指示检查全部 git log，确认无问题后发布正式 release；已提交内容不改、不回滚，beta 检查后合并 main 并触发 release
- 上一正式发布基线：`v3.0.3`（annotated tag 对象 `5eca372` -> `51e7d8e`，与 npm `latest=3.0.3` 对齐）
- 待发布目标：`beta` HEAD `a5fdd08` 合并到 `main` 后的树（`origin/main=51e7d8e`、`origin/beta=a5fdd08`）
- 审计范围：
  - `v3.0.3..a5fdd08`（共 17 个提交，覆盖全部未正式发布提交）
  - `v4.0.0-beta.2..a5fdd08`（beta 上预发布后的 4 个 docs/ci 提交）
- 预计 semantic-release 正式版本：`4.0.0`（major；`latest` 将由 `3.0.3` 更新为 `4.0.0`，`beta` 保持 `4.0.0-beta.2`）
- 审计结论：未发现缺少人工确认记录的破坏性提交；审计无 blocker，可继续 beta -> main 合并与正式发布。

## 1. 远端与本地状态

| 引用 | 提交 / 对象 | 说明 |
| --- | --- | --- |
| `origin/main` | `51e7d8e` | 上一正式基线 `v3.0.3` |
| `origin/beta` | `a5fdd08` | 本次待合并内容 |
| `v3.0.3` | tag 对象 `5eca372` -> `51e7d8e` | 正式基线 |
| `v4.0.0-beta.1` | `31746cd` | 已发布预发布 |
| `v4.0.0-beta.2` | `24ad997` | 已发布预发布 |
| npm dist-tags | `latest=3.0.3`、`beta=4.0.0-beta.2` | 当前状态 |
| GitHub Environment `npm` | `protection_rules=[]` | 不调整（按用户指示保持现状） |
| 远端历史 | `origin/main` 是 `a5fdd08` 祖先；`v3.0.3` 是 `a5fdd08` 祖先 | 可 fast-forward 合并，无 merge 提交 |

## 2. 提交清单（`v3.0.3..a5fdd08`，共 17 个）

| 提交 | 主题（type/scope） | 破坏性标记 / Breaking-Review | 影响摘要 |
| --- | --- | --- | --- |
| `083c78d` | `fix(deps): 升级 cheerio 与 domutils 修复安全漏洞` | 无 | 依赖安全升级、pnpm-lock、测试工具链与安全回归 |
| `43d9f58` | `chore(build): 现代化构建产物与工具链配置` | 无 | package exports/files/provenance、CLI 修复、pnpm 迁移 |
| `373a0b2` | `chore(ci): 迁移到 GitHub Actions 与 npm Trusted Publishing` | 无 | 移除 CircleCI，新增 CI/Release OIDC 工作流 |
| `e4f5dbc` | `chore(build)!: 迁移到 tsdown 并清理旧浏览器与 CI 链路` | `!` + `BREAKING CHANGE:` + `Breaking-Review: owner 2026-12-25 approved-with-migration` | 移除浏览器构建/`browser`/`src/shims/`/`jquery` 等；tsup -> tsdown；仅 Node |
| `b5e82fd` | `chore(release): 迁移到 semantic-release 与 npm OIDC 发布` | 无 | semantic-release 配置与发布流程迁移 |
| `73a992c` | `chore(lint): 迁移 ESLint 10、lint-md 与提交钩子` | 无 | ESLint 10/lint-md/husky/commitlint 迁移 |
| `e951e3d` | `fix(build)!: 对齐 Node 26 工具链与 semantic-release 发布保护` | `!` + `BREAKING CHANGE:` + `Breaking-Review: owner 2026-12-25 approved-with-migration` | Node `>=26.13.0`、类型文件 .d.ts/.d.mts、发布基线校验 |
| `ce04c7f` | `docs: 更新为约定式提交规范说明` | 无 | CONTRIBUTING 规范更新 |
| `55a4b5d` | `test: 补充现代化构建、发布与质量迁移回归测试` | 无 | 新增 3 个测试文件 16 个用例 |
| `31746cd` | `chore(release): 4.0.0-beta.1 [skip ci]` | 无 | semantic-release-bot 预发布提交 |
| `73dd78c` | `fix(ci): 迁移 pnpm 11 构建脚本配置` | 无 | pnpm 11 `allowBuilds` 修复 CI 安装 |
| `bd11247` | `docs: 澄清破坏性变更的人工确认要求` | 无 | 文档说明人工确认要求 |
| `24ad997` | `chore(release): 4.0.0-beta.2 [skip ci]` | 无 | semantic-release-bot 预发布提交 |
| `2b9d00e` | `docs: 增补发布前人工确认与 git log 审计规范` | 无 | 文档新增发布确认与审计规则 |
| `6da7eb7` | `docs: 归档 2026-12-25 发布前 git log 审计记录` | 无 | 审计记录归档 |
| `67c2836` | `ci(release): 改为手动触发并加入发布前 git log 审计` | 无 | release workflow 改为 workflow_dispatch + 审计脚本 |
| `a5fdd08` | `docs: 同步手动发布门禁与 GitHub/npm 环境配置说明` | 无 | 发布门禁与环境配置文档同步 |

## 3. 破坏性标记与 Breaking-Review 来源核查

- 仅 `e4f5dbc` 与 `e951e3d` 命中 header `!`、`BREAKING CHANGE:` 与 `Breaking-Review:`。
- 两条均记录：`Breaking-Review: owner 2026-12-25 approved-with-migration`；作者/提交者均为 `CaoMeiYouRen <caomeiyouren@qq.com>`。
- 当前会话未创建、未改写、未补写上述记录；未发现 AI 新填或缺失 `Breaking-Review:` 的破坏性提交。
- 来源说明：git 元数据只能证明提交身份与记录内容；本审计未发现伪造/新增痕迹。用户 2026-12-26 已明确授权在完成全量审计且不改已提交内容的前提下发布正式 release。
- 无 `--no-verify` 或 force 相关提交信息；历史为线性 17 个提交、0 个 merge 提交，`origin/main` 与 `v3.0.3` 均为 `a5fdd08` 祖先，合并可 fast-forward。

## 4. 真实破坏面与迁移文档

- `e4f5dbc`：移除浏览器端构建、`browser` 字段、`src/shims/`、`jquery` 可选依赖/peer 与旧 Rollup/Karma/Browserify/CI 脚本，构建迁移 tsdown，包仅支持 Node.js。
- `e951e3d`：`engines.node` `>=20.19.0` -> `>=26.13.0`；CI/Release 固定 Node 26.13.1；CJS 类型 `.d.cts` -> `.d.ts`，ESM 类型 `.d.mts`。
- 迁移文档 `MIGRATION.md`、`RELEASE.md` 均存在且在范围内有更新，覆盖破坏面、迁移路径与发布流程。

## 5. semantic-release 版本预测与发布说明

- `main` 自 `v3.0.3` 起含两笔 breaking（`e4f5dbc`、`e951e3d`）=> 预计正式版本 **`4.0.0`**（major，npm dist-tag `latest`）。
- `beta` 自 `v4.0.0-beta.2` 起仅 docs/ci 提交 => 无新 beta 版本，保持 `4.0.0-beta.2`。
- 正式发布说明要点：Node.js `>=26.13.0`、移除浏览器构建/`browser`/`src/shims`/`jquery`、构建迁移 tsdown、安全依赖升级（cheerio/domutils）、pnpm 11 CI 修复、发布门禁改为人工 workflow_dispatch + 发布前 git log 审计。

## 6. 风险与发布前约束

1. `e4f5dbc`、`e951e3d` 的 `Breaking-Review:` 为历史记录层证据；本审计未修改既有提交，按用户正式发布授权继续。
2. GitHub Environment `npm` 仍为 `protection_rules=[]`，npm Trusted Publisher 的 Environment name 为空/锁定；按用户明确指示**不调整**，发布 workflow 不依赖 Environment 暂停，人工确认由 workflow_dispatch + `confirm_release` 输入与发布前审计承担。
3. 旧审计记录 `docs/audits/2026-12-25-release-audit.md` 为历史快照（当时 release workflow 仍监听 push）；当前门禁已改为仅 `workflow_dispatch`。
4. 若发布 workflow 因 OIDC/外部配置失败，不修改配置、不改已提交内容，记录失败步骤并上报。
5. 本次审计不改 AGENTS.md、不改 npm/GitHub 外部配置、不回滚/改写既有提交。

## 7. 可复算命令与证据

```bash
git log --reverse --format='%H %ad %an <%ae> | %cn <%ce> | %s' --date=short v3.0.3..a5fdd08
git log --reverse --format='%H%n%s%n%b' v3.0.3..a5fdd08
git rev-list --count v3.0.3..a5fdd08
git rev-list --merges v3.0.3..a5fdd08
git merge-base --is-ancestor origin/main a5fdd08 && echo ok
git log --oneline --decorate v3.0.3..a5fdd08
node scripts/release-audit.mjs --branch main --base v3.0.3
node scripts/release-audit.mjs --branch beta
git ls-remote origin refs/heads/main refs/heads/beta 'refs/tags/*'
npm view @cao-mei-you-ren/postlight_parser dist-tags --json --registry=https://registry.npmjs.org/
```

- `release-audit.mjs --branch main --base v3.0.3`：17 commits，major，预计 `4.0.0`，无缺失 Breaking-Review。
- `release-audit.mjs --branch beta`：自 `v4.0.0-beta.2` 4 commits，预计无新版本。
- 远端 refs：`main=51e7d8e`、`beta=a5fdd08`、tags `v3.0.3`/`v4.0.0-beta.1`/`v4.0.0-beta.2`；npm `latest=3.0.3`、`beta=4.0.0-beta.2`。
- 最近状态：CI `51809544362`（beta@a5fdd08）success；Environment `npm` `protection_rules=[]`；GitHub Releases 仅 `v4.0.0-beta.1`/`v4.0.0-beta.2` prerelease。

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const RELEASE_TYPE_RANK = {
    none: 0,
    patch: 1,
    minor: 2,
    major: 3,
}

const RELEASE_RULES = {
    feat: 'minor',
    fix: 'patch',
    perf: 'patch',
    revert: 'patch',
}

export function parseVersion(value) {
    const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/.exec(String(value || '').trim())
    if (!match) {
        return null
    }
    return {
        major: Number(match[1]),
        minor: Number(match[2]),
        patch: Number(match[3]),
        prerelease: match[4] ? match[4].split('.') : [],
    }
}

export function formatVersion(version) {
    const base = `${version.major}.${version.minor}.${version.patch}`
    return version.prerelease.length > 0 ? `${base}-${version.prerelease.join('.')}` : base
}

function comparePrereleaseIdentifiers(left, right) {
    if (left === right) {
        return 0
    }
    const leftNumber = /^\d+$/.test(left)
    const rightNumber = /^\d+$/.test(right)
    if (leftNumber && rightNumber) {
        return Number(left) - Number(right)
    }
    if (leftNumber) {
        return -1
    }
    if (rightNumber) {
        return 1
    }
    return left < right ? -1 : 1
}

export function compareVersions(left, right) {
    const a = typeof left === 'string' ? parseVersion(left) : left
    const b = typeof right === 'string' ? parseVersion(right) : right
    if (!a || !b) {
        throw new Error(`无法比较版本: ${left} / ${right}`)
    }
    for (const key of ['major', 'minor', 'patch']) {
        if (a[key] !== b[key]) {
            return a[key] - b[key]
        }
    }
    if (a.prerelease.length === 0 && b.prerelease.length === 0) {
        return 0
    }
    if (a.prerelease.length === 0) {
        return 1
    }
    if (b.prerelease.length === 0) {
        return -1
    }
    const length = Math.max(a.prerelease.length, b.prerelease.length)
    for (let index = 0; index < length; index += 1) {
        if (a.prerelease[index] === undefined) {
            return -1
        }
        if (b.prerelease[index] === undefined) {
            return 1
        }
        const compared = comparePrereleaseIdentifiers(a.prerelease[index], b.prerelease[index])
        if (compared !== 0) {
            return compared
        }
    }
    return 0
}

function bumpVersion(version, releaseType) {
    const base = {
        major: version.major,
        minor: version.minor,
        patch: version.patch,
        prerelease: [],
    }
    if (releaseType === 'patch') {
        return version.prerelease.length > 0
            ? base
            : { ...base, patch: version.patch + 1 }
    }
    if (releaseType === 'minor') {
        if (version.prerelease.length > 0 && version.patch === 0) {
            return base
        }
        return { ...base, minor: version.minor + 1, patch: 0 }
    }
    if (releaseType === 'major') {
        if (version.prerelease.length > 0 && version.minor === 0 && version.patch === 0) {
            return base
        }
        return { major: version.major + 1, minor: 0, patch: 0, prerelease: [] }
    }
    return null
}

export function selectLastTag(tags, branch) {
    const prereleaseChannel = branch === 'beta' ? 'beta' : null
    return tags
        .map((tag) => ({ tag, version: parseVersion(tag) }))
        .filter(({ version }) => Boolean(version))
        .filter(({ version }) => {
            if (version.prerelease.length === 0) {
                return true
            }
            return prereleaseChannel !== null && version.prerelease[0] === prereleaseChannel
        })
        .sort((left, right) => compareVersions(right.version, left.version))[0]?.tag ?? null
}

export function predictNextVersion({ lastTag, branch, releaseType }) {
    if (!releaseType || releaseType === 'none') {
        return null
    }
    if (!['main', 'beta'].includes(branch)) {
        throw new Error(`不支持的分支: ${branch}`)
    }
    if (!lastTag) {
        return branch === 'beta' ? '1.0.0-beta.1' : '1.0.0'
    }
    const lastVersion = parseVersion(lastTag)
    if (!lastVersion) {
        throw new Error(`无法解析上一个 tag: ${lastTag}`)
    }
    if (branch === 'main') {
        return formatVersion(bumpVersion(lastVersion, releaseType))
    }
    const prerelease = 'beta'
    if (lastVersion.prerelease[0] === prerelease) {
        const nextPrereleaseNumber = String(Number(lastVersion.prerelease[1] || 0) + 1)
        const incrementedPrerelease = {
            ...lastVersion,
            prerelease: [prerelease, nextPrereleaseNumber],
        }
        const bumpedBase = `${formatVersion(bumpVersion(lastVersion, releaseType))}-${prerelease}.1`
        return compareVersions(incrementedPrerelease, bumpedBase) >= 0
            ? formatVersion(incrementedPrerelease)
            : bumpedBase
    }
    return `${formatVersion(bumpVersion(lastVersion, releaseType))}-${prerelease}.1`
}

export function analyzeCommit({
    hash = '',
    subject = '',
    author = '',
    committer = '',
    body = '',
}) {
    const message = `${subject}\n${body}`
    const match = /^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s*(.*)$/.exec(subject)
    const type = match?.[1]?.toLowerCase() ?? ''
    const scope = match?.[2] ?? ''
    const bang = Boolean(match?.[3])
    const footerBreaking = /(^|\n)BREAKING[ -]CHANGE:\s*/.test(body)
        || /(^|\n)BREAKING[ -]CHANGE:\s*/.test(message)
    const breaking = bang || footerBreaking
    const breakingReview = (message.match(/^Breaking-Review:\s*(.+)$/gm) ?? [])
        .map((line) => line.replace(/^Breaking-Review:\s*/, '').trim())
        .filter(Boolean)
    const releaseType = breaking ? 'major' : (RELEASE_RULES[type] ?? 'none')
    const automationIdentity = /(\bbot\b|semantic-release|github-actions|opencode|ai-agent|chatgpt|claude)/i
        .test(`${author} ${committer}`)
    return {
        hash,
        subject,
        author,
        committer,
        type,
        scope,
        bang,
        footerBreaking,
        breaking,
        releaseType,
        breakingReview,
        missingBreakingReview: breaking && breakingReview.length === 0,
        breakingReviewSource: breakingReview.length === 0
            ? null
            : {
                author,
                committer,
                suspectedAiSelfFilled: automationIdentity
                    ? '疑似（作者/提交者身份含自动化关键词，需人工核验）'
                    : '无法判定（仅凭 git 元数据不能证明人工填写，需人工核验）',
            },
    }
}

export function determineReleaseType(commits) {
    return commits.reduce((current, commit) => (
        RELEASE_TYPE_RANK[commit.releaseType] > RELEASE_TYPE_RANK[current]
            ? commit.releaseType
            : current
    ), 'none')
}

export function buildReleaseAudit({
    branch,
    lastTag,
    commits,
    migrationDocs = {},
}) {
    if (!['main', 'beta'].includes(branch)) {
        throw new Error(`不支持的分支: ${branch}`)
    }
    if (!lastTag) {
        throw new Error('未找到可用的上一个 v* tag，拒绝生成发布审计')
    }
    const analyzedCommits = commits.map(analyzeCommit)
    const releaseType = determineReleaseType(analyzedCommits)
    const nextVersion = predictNextVersion({
        lastTag,
        branch,
        releaseType,
    })
    return {
        branch,
        lastTag,
        commits: analyzedCommits,
        releaseType,
        nextVersion,
        breakingCommits: analyzedCommits.filter((commit) => commit.breaking),
        missingBreakingReview: analyzedCommits.filter((commit) => commit.missingBreakingReview),
        migrationDocs,
    }
}

export function renderReleaseAudit(audit) {
    const lines = [
        '# Release 前 git log 审计',
        '',
        `- 目标分支: \`${audit.branch}\``,
        `- 上一个 tag: \`${audit.lastTag}\``,
        `- 提交范围: \`${audit.lastTag}..HEAD\`（${audit.commits.length} 个提交）`,
        `- 预期变更级别: \`${audit.releaseType}\``,
        `- 预计 semantic-release 版本: ${audit.nextVersion ? `\`${audit.nextVersion}\`` : '无（无 release 触发提交，semantic-release 将跳过发布）'}`,
        `- 迁移文档: MIGRATION.md=${audit.migrationDocs['MIGRATION.md']?.exists ? '存在' : '缺失'}（范围内${audit.migrationDocs['MIGRATION.md']?.changedInRange ? '有' : '无'}变更），RELEASE.md=${audit.migrationDocs['RELEASE.md']?.exists ? '存在' : '缺失'}（范围内${audit.migrationDocs['RELEASE.md']?.changedInRange ? '有' : '无'}变更）`,
        '- 审计结论仅为证据与风险提示，不自动批准发布；必须由人工复核并在 `workflow_dispatch` 中显式确认，且遵守 Environment 审批与发布前人工确认规则。',
        '',
        '## 破坏性标记与人工确认来源',
        '',
    ]

    if (audit.breakingCommits.length === 0) {
        lines.push('- 未发现 `!` 或 `BREAKING CHANGE:` 破坏性提交。')
    } else {
        audit.breakingCommits.forEach((commit) => {
            const markers = []
            if (commit.bang) {
                markers.push('header `!`')
            }
            if (commit.footerBreaking) {
                markers.push('`BREAKING CHANGE:` footer')
            }
            lines.push(`- \`${commit.hash.slice(0, 7)}\` ${commit.subject}`)
            lines.push(`  - 标记: ${markers.join(' + ') || '-'}`)
            lines.push(`  - 作者/提交者: ${commit.author || '-'} / ${commit.committer || '-'}`)
            lines.push(`  - Breaking-Review: ${commit.breakingReview.length > 0 ? commit.breakingReview.map((item) => `\`${item}\``).join('；') : '缺失（不得发布）'}`)
            if (commit.breakingReviewSource) {
                lines.push(`  - 来源核验: ${commit.breakingReviewSource.suspectedAiSelfFilled}`)
            }
        })
    }

    lines.push('', '## 提交清单', '')
    audit.commits.forEach((commit) => {
        lines.push(`- \`${commit.hash.slice(0, 7)}\` ${commit.subject}（type=${commit.type || '-'}，scope=${commit.scope || '-'}，release=${commit.releaseType}，breaking=${commit.breaking ? 'yes' : 'no'}）`)
    })

    lines.push('', '## 发布说明要点', '')
    const breakingNotes = audit.breakingCommits.map((commit) => commit.subject)
    const fixes = audit.commits.filter((commit) => commit.type === 'fix' && !commit.breaking).map((commit) => commit.subject)
    const features = audit.commits.filter((commit) => commit.type === 'feat' && !commit.breaking).map((commit) => commit.subject)
    lines.push(`- Breaking: ${breakingNotes.length > 0 ? breakingNotes.join('；') : '无'}`)
    lines.push(`- Fixes: ${fixes.length > 0 ? fixes.join('；') : '无'}`)
    lines.push(`- Features: ${features.length > 0 ? features.join('；') : '无'}`)
    lines.push('- 迁移说明: 见仓库 `MIGRATION.md` 与 `RELEASE.md`（破坏性发布前必须核对迁移路径与影响范围）。')

    lines.push('', '## 风险与人工确认要求', '')
    if (audit.missingBreakingReview.length > 0) {
        audit.missingBreakingReview.forEach((commit) => {
            lines.push(`- 阻断: \`${commit.hash.slice(0, 7)}\` 为破坏性提交但缺少 \`Breaking-Review:\` 人工确认记录，不得发布。`)
        })
    } else {
        lines.push('- 未发现缺少 `Breaking-Review:` 的破坏性提交。')
    }
    lines.push('- `Breaking-Review:` 仅作为记录层证据，无法完全证明来源为人工；仍需人工核验并完成发布前确认。')
    lines.push('- 发布前必须确认 CI 已通过、已完成人工 git log 审计并由用户明确确认触发 release。')

    lines.push('', '## 可复算命令', '', '```bash', `git log --oneline --decorate ${audit.lastTag}..HEAD`, `git log --reverse --format='%H%n%s%n%an <%ae>%n%cn <%ce>%n%b' ${audit.lastTag}..HEAD`, `git diff --name-only ${audit.lastTag}..HEAD -- MIGRATION.md RELEASE.md`, 'git tag --merged HEAD --list \'v*\' --sort=-v:refname', '```')

    return `${lines.join('\n')}\n`
}

function runGit(args, cwd = rootDir) {
    return execFileSync('git', args, {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
}

function parseCliArgs(argv) {
    const result = {
        branch: process.env.RELEASE_BRANCH || process.env.GITHUB_REF_NAME || '',
        base: '',
    }
    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index]
        if (arg === '--branch') {
            result.branch = argv[index + 1] || ''
            index += 1
        } else if (arg.startsWith('--branch=')) {
            result.branch = arg.slice('--branch='.length)
        } else if (arg === '--base') {
            result.base = argv[index + 1] || ''
            index += 1
        } else if (arg.startsWith('--base=')) {
            result.base = arg.slice('--base='.length)
        } else {
            throw new Error(`未知参数: ${arg}`)
        }
    }
    return result
}

function getCurrentBranch() {
    try {
        return runGit(['rev-parse', '--abbrev-ref', 'HEAD'])
    } catch {
        return ''
    }
}

function readCommitsSince(lastTag) {
    const format = '%H%x1f%s%x1f%an <%ae>%x1f%cn <%ce>%x1f%b%x1e'
    const raw = runGit(['log', '--reverse', `--format=${format}`, `${lastTag}..HEAD`])
    return raw
        .split('\x1e')
        .map((record) => record.replace(/^\r?\n/, ''))
        .filter(Boolean)
        .map((record) => {
            const [hash, subject, author, committer, ...bodyParts] = record.split('\x1f')
            return {
                hash,
                subject,
                author,
                committer,
                body: bodyParts.join('\x1f'),
            }
        })
}

function readMigrationDocs(lastTag) {
    const changed = runGit(['diff', '--name-only', `${lastTag}..HEAD`]).split('\n').filter(Boolean)
    return Object.fromEntries(['MIGRATION.md', 'RELEASE.md'].map((file) => [
        file,
        {
            exists: fs.existsSync(path.join(rootDir, file)),
            changedInRange: changed.includes(file),
        },
    ]))
}

export function mainArgs(argv = process.argv.slice(2)) {
    const { branch: branchArg, base } = parseCliArgs(argv)
    const branch = branchArg || getCurrentBranch()
    if (!['main', 'beta'].includes(branch)) {
        throw new Error(`Release 审计仅支持 main 或 beta 分支，当前分支: ${branch || '未知'}`)
    }
    const tags = runGit(['tag', '--merged', 'HEAD', '--list', 'v*'])
        .split('\n')
        .map((tag) => tag.trim())
        .filter(Boolean)
    const lastTag = base || selectLastTag(tags, branch)
    if (!lastTag) {
        throw new Error('未找到可用的上一个 v* tag，拒绝生成发布审计')
    }
    const audit = buildReleaseAudit({
        branch,
        lastTag,
        commits: readCommitsSince(lastTag),
        migrationDocs: readMigrationDocs(lastTag),
    })
    const markdown = renderReleaseAudit(audit)
    if (process.env.GITHUB_STEP_SUMMARY) {
        fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown)
    }
    console.log(markdown)
    if (audit.missingBreakingReview.length > 0) {
        const hashes = audit.missingBreakingReview.map((commit) => commit.hash.slice(0, 7)).join(', ')
        console.error(`::error::存在缺少 Breaking-Review 人工确认记录的破坏性提交: ${hashes}`)
        process.exitCode = 1
    }
    return audit
}

const isMain = process.argv[1]
    && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isMain) {
    try {
        mainArgs()
    } catch (error) {
        console.error(error instanceof Error ? error.message : String(error))
        process.exitCode = 1
    }
}

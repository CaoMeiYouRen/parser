import assert from 'assert'
import path from 'path'
import { execFileSync } from 'child_process'

const rootDir = path.resolve(__dirname, '..')

const runAuditModule = (source) => {
    const output = execFileSync(
        process.execPath,
        ['--input-type=module', '-e', source],
        {
            cwd: rootDir,
            encoding: 'utf8',
        },
    )
    return JSON.parse(output.trim())
}

describe('release pre-audit script', () => {
    it('analyzes breaking markers, Breaking-Review source and missing confirmation', () => {
        const result = runAuditModule(`
            import { analyzeCommit } from './scripts/release-audit.mjs'
            const withReview = analyzeCommit({
                hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
                subject: 'feat(api)!: 移除旧接口',
                author: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                committer: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                body: 'BREAKING CHANGE: 旧接口已移除\\n\\nBreaking-Review: owner 2026-12-25 approved-with-migration',
            })
            const missingReview = analyzeCommit({
                hash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
                subject: 'fix!: 破坏性修复',
                author: 'AI Bot <bot@example.com>',
                committer: 'AI Bot <bot@example.com>',
                body: 'BREAKING CHANGE: 行为变更',
            })
            const docs = analyzeCommit({
                hash: 'cccccccccccccccccccccccccccccccccccccccc',
                subject: 'docs: 文档更新',
                author: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                committer: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                body: '',
            })
            const fix = analyzeCommit({
                hash: 'dddddddddddddddddddddddddddddddddddddddd',
                subject: 'fix(ci): 修复配置',
                author: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                committer: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                body: '',
            })
            console.log(JSON.stringify({ withReview, missingReview, docs, fix }))
        `)

        assert.equal(result.withReview.breaking, true)
        assert.equal(result.withReview.releaseType, 'major')
        assert.equal(result.withReview.missingBreakingReview, false)
        assert.deepEqual(result.withReview.breakingReview, ['owner 2026-12-25 approved-with-migration'])
        assert(result.withReview.breakingReviewSource.suspectedAiSelfFilled.includes('无法判定'))

        assert.equal(result.missingReview.breaking, true)
        assert.equal(result.missingReview.missingBreakingReview, true)
        assert.equal(result.missingReview.breakingReviewSource, null)
        assert(result.missingReview.bang)

        assert.equal(result.docs.releaseType, 'none')
        assert.equal(result.docs.breaking, false)
        assert.equal(result.fix.releaseType, 'patch')
    })

    it('predicts versions using semantic-release branch rules', () => {
        const result = runAuditModule(`
            import { predictNextVersion, selectLastTag } from './scripts/release-audit.mjs'
            const tags = ['v3.0.3', 'v4.0.0-beta.1', 'v4.0.0-beta.2']
            console.log(JSON.stringify({
                mainBreaking: predictNextVersion({ lastTag: 'v3.0.3', branch: 'main', releaseType: 'major' }),
                mainMinor: predictNextVersion({ lastTag: 'v3.0.3', branch: 'main', releaseType: 'minor' }),
                mainPatch: predictNextVersion({ lastTag: 'v3.0.3', branch: 'main', releaseType: 'patch' }),
                betaBreaking: predictNextVersion({ lastTag: 'v3.0.3', branch: 'beta', releaseType: 'major' }),
                betaPatch: predictNextVersion({ lastTag: 'v4.0.0-beta.1', branch: 'beta', releaseType: 'patch' }),
                betaNone: predictNextVersion({ lastTag: 'v4.0.0-beta.2', branch: 'beta', releaseType: 'none' }),
                betaMajor: predictNextVersion({ lastTag: 'v4.0.0-beta.2', branch: 'beta', releaseType: 'major' }),
                lastBeta: selectLastTag(tags, 'beta'),
                lastMain: selectLastTag(tags, 'main'),
            }))
        `)

        assert.equal(result.mainBreaking, '4.0.0')
        assert.equal(result.mainMinor, '3.1.0')
        assert.equal(result.mainPatch, '3.0.4')
        assert.equal(result.betaBreaking, '4.0.0-beta.1')
        assert.equal(result.betaPatch, '4.0.0-beta.2')
        assert.equal(result.betaNone, null)
        assert.equal(result.betaMajor, '4.0.0-beta.3')
        assert.equal(result.lastBeta, 'v4.0.0-beta.2')
        assert.equal(result.lastMain, 'v3.0.3')
    })

    it('renders reproducible audit evidence without auto-approval', () => {
        const result = runAuditModule(`
            import { buildReleaseAudit, renderReleaseAudit } from './scripts/release-audit.mjs'
            const audit = buildReleaseAudit({
                branch: 'main',
                lastTag: 'v3.0.3',
                commits: [
                    {
                        hash: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
                        subject: 'feat(api)!: 移除旧接口',
                        author: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                        committer: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                        body: 'BREAKING CHANGE: 旧接口已移除\\n\\nBreaking-Review: owner 2026-12-25 approved-with-migration',
                    },
                ],
                migrationDocs: {
                    'MIGRATION.md': { exists: true, changedInRange: true },
                    'RELEASE.md': { exists: true, changedInRange: true },
                },
            })
            const missing = buildReleaseAudit({
                branch: 'beta',
                lastTag: 'v4.0.0-beta.1',
                commits: [
                    {
                        hash: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
                        subject: 'fix!: 破坏性修复',
                        author: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                        committer: 'CaoMeiYouRen <caomeiyouren@qq.com>',
                        body: 'BREAKING CHANGE: 行为变更',
                    },
                ],
                migrationDocs: {
                    'MIGRATION.md': { exists: true, changedInRange: false },
                    'RELEASE.md': { exists: true, changedInRange: false },
                },
            })
            console.log(JSON.stringify({
                markdown: renderReleaseAudit(audit),
                missingMarkdown: renderReleaseAudit(missing),
            }))
        `)

        assert(result.markdown.includes('预计 semantic-release 版本: `4.0.0`'))
        assert(result.markdown.includes('Breaking-Review'))
        assert(result.markdown.includes('可复算命令'))
        assert(result.markdown.includes('不自动批准发布'))
        assert(result.missingMarkdown.includes('阻断:'))
        assert(result.missingMarkdown.includes('缺少'))
    })
})

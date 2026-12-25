import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { parse as parseYaml } from 'yaml'

const rootDir = path.resolve(__dirname, '..')
const readText = (relativePath) =>
    fs.readFileSync(path.join(rootDir, relativePath), 'utf8')
const readJson = (relativePath) =>
    JSON.parse(readText(relativePath))

const pkg = readJson('package.json')
const ciText = readText('.github/workflows/ci.yml')
const releaseText = readText('.github/workflows/release.yml')
const ciWorkflow = parseYaml(ciText)
const releaseWorkflow = parseYaml(releaseText)
const releaseDoc = readText('RELEASE.md')

const allReleaseSteps = () => releaseWorkflow.jobs.release.steps

describe('semantic-release and npm OIDC release contract', () => {
    it('parses GitHub Actions workflows and restricts triggers to expected events', () => {
        assert.equal(ciWorkflow.name, 'CI')
        assert.equal(releaseWorkflow.name, 'Release')
        assert.deepEqual(ciWorkflow.on.push.branches, ['main', 'beta'])
        assert(ciWorkflow.on.pull_request !== undefined)
        assert.equal(releaseWorkflow.on.push, undefined)
        assert.equal(releaseWorkflow.on.pull_request, undefined)
        assert.equal(releaseWorkflow.on.tags, undefined)
        assert(releaseWorkflow.on.workflow_dispatch !== undefined)
        assert.equal(releaseWorkflow.on.workflow_dispatch.inputs.confirm_release.required, true)
        assert.equal(releaseWorkflow.on.workflow_dispatch.inputs.confirm_release.type, 'boolean')
    })

    it('requires manual dispatch confirmation and runs git log audit before release', () => {
        const steps = allReleaseSteps()
        const confirmStep = steps.find((step) =>
            String(step.name || '').includes('Verify manual release confirmation'),
        )
        assert(confirmStep, 'missing manual release confirmation guard')

        const confirmScript = String(confirmStep.run || '')
        assert(confirmScript.includes('RELEASE_CONFIRMED'))
        assert(confirmScript.includes('refs/heads/main|refs/heads/beta'))
        assert(confirmScript.includes('exit 1'))

        const auditIndex = steps.findIndex((step) =>
            String(step.run || '').includes('node scripts/release-audit.mjs'),
        )
        const releaseIndex = steps.findIndex((step) =>
            String(step.run || '').includes('pnpm run release'),
        )
        assert(auditIndex > -1, 'missing release git log audit step')
        assert(releaseIndex > -1, 'missing release step')
        assert(auditIndex < releaseIndex, 'release audit must run before release')
        assert.equal(steps[auditIndex].env.RELEASE_BRANCH, '${{ github.ref_name }}')
        assert(fs.existsSync(path.join(rootDir, 'scripts/release-audit.mjs')))

        const checkout = steps.find((step) =>
            String(step.uses || '').startsWith('actions/checkout'),
        )
        assert.equal(checkout.with.ref, '${{ github.ref }}')
        assert.equal(releaseWorkflow.jobs.release.environment, 'npm')
    })

    it('uses npm OIDC trusted publishing without token secrets', () => {
        assert.equal(releaseWorkflow.permissions.contents, 'read')
        assert.equal(releaseWorkflow.jobs.release.environment, 'npm')

        const jobPermissions = releaseWorkflow.jobs.release.permissions
        assert.equal(jobPermissions.contents, 'write')
        assert.equal(jobPermissions['id-token'], 'write')

        assert.equal(/NPM_TOKEN|NODE_AUTH_TOKEN/.test(releaseText), false)
        assert.equal(/NPM_TOKEN|NODE_AUTH_TOKEN/.test(ciText), false)
        assert.equal(
            /NPM_TOKEN|NODE_AUTH_TOKEN/.test(readText('release.config.mjs')),
            false,
        )

        const stepsText = JSON.stringify(allReleaseSteps())
        assert(stepsText.includes('registry-url'))
        assert(stepsText.includes('https://registry.npmjs.org'))
        assert(stepsText.includes('package-manager-cache'))
        assert(stepsText.includes('pnpm run release'))
        assert.equal(stepsText.includes('secrets.NPM_TOKEN'), false)

        const releaseStep = allReleaseSteps().find((step) =>
            String(step.run || '').includes('pnpm run release'),
        )
        assert.equal(releaseStep.env.GITHUB_TOKEN, '${{ secrets.GITHUB_TOKEN }}')
        assert.equal(Object.keys(releaseStep.env).length, 1)
    })

    it('configures protected release baseline and pinned runtime in workflows', () => {
        const steps = allReleaseSteps()
        const guard = steps.find((step) =>
            String(step.run || '').includes('Verify')
            || String(step.name || '').includes('Verify release baseline'),
        )
        assert(guard, 'missing release baseline guard')
        assert(guard.run.includes('v*'))
        assert(guard.run.includes('npm view @cao-mei-you-ren/postlight_parser version'))
        assert(guard.run.includes('exit 1'))
        assert(guard.run.includes('sort -V'))
        assert(guard.run.includes('NPM_LATEST'))

        const checkout = steps.find((step) => String(step.uses || '').startsWith('actions/checkout'))
        assert.equal(checkout.with['fetch-depth'], 0)
        assert.equal(checkout.with['persist-credentials'], false)

        const nodeSetup = steps.find((step) =>
            String(step.uses || '').startsWith('actions/setup-node'),
        )
        assert.equal(String(nodeSetup.with['node-version']), '26.13.1')

        const ciNode = ciWorkflow.jobs.test.steps.find((step) =>
            String(step.uses || '').startsWith('actions/setup-node'),
        )
        assert.equal(String(ciNode.with['node-version']), '26.13.1')
        assert.equal(ciWorkflow.permissions.contents, 'read')

        const ciCommands = ciWorkflow.jobs.test.steps
            .map((step) => String(step.run || ''))
            .join('\n');
        [
            'pnpm install --frozen-lockfile',
            'pnpm run lint:ci',
            'pnpm run build',
            'pnpm run smoke:build',
            'pnpm test:node',
        ].forEach((command) => {
            assert(ciCommands.includes(command), `CI missing command: ${command}`)
        })
    })

    it('loads release.config.mjs and shareable semantic-release config', () => {
        const script = `
      import config from './release.config.mjs';
      import shareable from 'semantic-release-cmyr-config';
      console.log(JSON.stringify({ config, plugins: shareable.plugins }));
    `
        const output = execFileSync(
            process.execPath,
            ['--input-type=module', '-e', script],
            { cwd: rootDir, encoding: 'utf8' },
        )
        const data = JSON.parse(output.trim())

        assert.deepEqual(data.config.branches, ['main', { name: 'beta', prerelease: true }])
        assert.deepEqual(data.config.extends, ['semantic-release-cmyr-config'])

        const pluginText = JSON.stringify(data.plugins)
        assert(pluginText.includes('@semantic-release/commit-analyzer'))
        assert(pluginText.includes('conventional-changelog-cmyr-config'))
        assert(pluginText.includes('@semantic-release/release-notes-generator'))
        assert(pluginText.includes('@semantic-release/changelog'))
        assert(pluginText.includes('@semantic-release/npm'))
        assert(pluginText.includes('@semantic-release/github'))
        assert(pluginText.includes('@semantic-release/git'))

        assert.equal(pkg.devDependencies['semantic-release'], '^26.0.3')
        assert.equal(pkg.devDependencies['semantic-release-cmyr-config'], '^1.1.2')
        assert.equal(
            pkg.devDependencies['conventional-changelog-cmyr-config'],
            '^3.1.3',
        )
        assert.equal(pkg.scripts.release, 'semantic-release')
        assert.equal(pkg.scripts['release:dry'], 'semantic-release --dry-run --no-ci')
        assert.equal(pkg.publishConfig.provenance, true)
        assert.equal(pkg.publishConfig.access, 'public')
    })

    it('documents Trusted Publisher fields and first-release baseline risk', () => {
        [
            'CaoMeiYouRen',
            'parser',
            'release.yml',
            'Environment name：`npm`',
            'npm publish',
            'v3.0.3',
            '1.0.0',
            'Trusted Publisher',
            '26.13.0',
        ].forEach((text) => {
            assert(releaseDoc.includes(text), `RELEASE.md missing: ${text}`)
        })

        const migrationDoc = readText('MIGRATION.md')
        assert(migrationDoc.includes('26.13.0'))
        assert(migrationDoc.includes('browser'))
        assert(migrationDoc.includes('semantic-release'))
        assert(migrationDoc.includes('v3.0.3'))
        assert.equal(pkg.engines.node, '>=26.13.0')
        assert.equal(readText('.nvmrc').trim(), '26.13.1')
    })
})

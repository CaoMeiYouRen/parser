import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { ESLint } from 'eslint'
import { parse as parseYaml } from 'yaml'

const rootDir = path.resolve(__dirname, '..')
const pkg = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'),
)
const readText = (relativePath) =>
    fs.readFileSync(path.join(rootDir, relativePath), 'utf8')

describe('legacy CI and build chain cleanup', () => {
    it('removes obsolete CircleCI, rollup, browserify, karma, shim and legacy config files', () => {
        const obsoleteFiles = [
            '.circleci/config.yml',
            'rollup.config.js',
            'rollup.config.esm.js',
            'rollup.config.web.js',
            'scripts/rollup.config.js',
            'karma.conf.js',
            'scripts/karma.conf.js',
            'scripts/proxy-browser-test.js',
            'scripts/comment-for-pr.js',
            'scripts/generate-custom-parser.js',
            'scripts/generate-fixture-preview.js',
            'scripts/pr-parser-preview.sh',
            'scripts/write-test-report.js',
            'scripts/update-fixtures.js',
            'src/shims/cheerio-query.js',
            'src/shims/iconv-lite.js',
            'tsup.config.ts',
            '.eslintrc',
            '.eslintignore',
            '.prettierrc',
            '.prettierignore',
            '.remarkrc',
        ]
        obsoleteFiles.forEach((file) => {
            assert.equal(
                fs.existsSync(path.join(rootDir, file)),
                false,
                `obsolete file still exists: ${file}`,
            )
        })

        const workflows = fs
            .readdirSync(path.join(rootDir, '.github/workflows'))
            .sort()
        assert.deepEqual(workflows, ['ci.yml', 'release.yml'])
        const ci = parseYaml(readText('.github/workflows/ci.yml'))
        const release = parseYaml(readText('.github/workflows/release.yml'))
        assert.equal(ci.jobs.test.name, 'Test')
        assert.equal(release.jobs.release.name, 'Release')
    })

    it('has no legacy scripts, browser field, or obsolete dependencies', () => {
        const scriptText = Object.values(pkg.scripts).join('\n')
        assert.equal(
            /rollup|karma|browserify|\btsup\b|\byarn\b|\bremark\b|\bprettier\b|build:web|test:web|generate-parser|circleci/i.test(
                scriptText,
            ),
            false,
        )

        const obsoleteDevDependencies = [
            '@jesses/circle-github-bot',
            '@octokit/rest',
            '@babel/polyfill',
            'babelify',
            'babelrc-rollup',
            'brfs',
            'brfs-babel',
            'browser-request',
            'browserify',
            'changelog-maker',
            'express',
            'inquirer',
            'jasmine-core',
            'karma',
            'karma-browserify',
            'karma-chrome-launcher',
            'karma-cli',
            'karma-jasmine',
            'karma-mocha',
            'karma-requirejs',
            'mocha',
            'ora',
            'request',
            'requirejs',
            'rimraf',
            'rollup',
            'rollup-plugin-babel',
            'rollup-plugin-commonjs',
            'rollup-plugin-node-globals',
            'rollup-plugin-node-resolve',
            'rollup-plugin-terser',
            'rollup-plugin-uglify',
            'tsup',
            'watchify',
            'prettier',
            'remark-cli',
            'remark-lint',
            'remark-preset-lint-recommended',
            'babel-eslint',
            'eslint-config-airbnb',
            'eslint-config-prettier',
            'eslint-plugin-babel',
            'eslint-plugin-import',
            'eslint-plugin-jsx-a11y',
            'eslint-plugin-react',
        ]
        obsoleteDevDependencies.forEach((dependency) => {
            assert.equal(
                pkg.devDependencies[dependency],
                undefined,
                `obsolete devDependency: ${dependency}`,
            )
        })
        assert.equal(pkg.dependencies.jquery, undefined)
        assert.equal(pkg.dependencies['@postlight/ci-failed-test-reporter'], undefined)
        assert.equal(pkg.peerDependencies.jquery, undefined)
        assert.equal(pkg.browser, undefined)
        assert.equal(pkg.husky, undefined)
    })
})

describe('quality tool migration contract', () => {
    it('uses ESLint 10 flat config and key rules cover source and test files', async () => {
        assert(pkg.devDependencies.eslint.startsWith('^10.'))
        assert(pkg.devDependencies['eslint-config-cmyr'].startsWith('^3.'))
        assert.equal(pkg.devDependencies['@lint-md/cli'], '^3.0.0')
        assert.equal(pkg.scripts['lint:ci'].includes('eslint . --quiet'), true)
        assert.equal(pkg.scripts['lint:ci'].includes('pnpm lint:md'), true)
        assert.equal(pkg.scripts['lint:md'].includes('lint-md'), true)

        const eslintConfig = readText('eslint.config.mjs')
        assert(eslintConfig.includes('from \'eslint-config-cmyr\''))
        assert.equal(eslintConfig.includes('...eslint-disable'), false)
        assert.equal(eslintConfig.includes('\'**\''), false)

        const eslint = new ESLint({ cwd: rootDir })
        const [result] = await eslint.lintText('if (true) foo()\n', {
            filePath: path.join(rootDir, 'src/lint-probe.js'),
        })
        assert(
            result.messages.some((message) => message.ruleId === 'curly' && message.severity === 2),
            'curly rule should be active as error',
        )

        const [testResult] = await eslint.lintText('const x = 1\nif (x) foo()\n', {
            filePath: path.join(rootDir, 'src/lint-probe.test.js'),
        })
        assert(
            testResult.messages.some(
                (message) => message.ruleId === 'curly' && message.severity === 2,
            ),
            'ESLint should also apply error rules to test files',
        )

        assert.equal(await eslint.isPathIgnored(path.join(rootDir, 'dist/mercury.cjs')), true)
        assert.equal(await eslint.isPathIgnored(path.join(rootDir, 'src/mercury.js')), false)
        assert.equal(await eslint.isPathIgnored(path.join(rootDir, 'src/mercury.test.js')), false)
    })

    it('configures markdown, husky, lint-staged and commitlint without legacy tools', () => {
        assert.equal(pkg.scripts['lint:md'].includes('lint-md'), true)
        assert.equal(pkg.scripts.prepare, 'husky')
        assert.equal(pkg.devDependencies.husky, '^9.1.7')
        assert.equal(pkg.devDependencies['lint-staged'], '^17.7.1')
        assert.equal(pkg.devDependencies.commitlint, '^21.3.0')
        assert.equal(pkg.devDependencies['commitlint-config-cmyr'], '^2.0.0')

        const preCommit = readText('.husky/pre-commit')
        const commitMsg = readText('.husky/commit-msg')
        assert(preCommit.includes('lint-staged'))
        assert(commitMsg.includes('commitlint'))
        assert(readText('commitlint.config.mjs').includes('extends: [\'cmyr\']'))

        const stagedKeys = Object.keys(pkg['lint-staged'])
        assert(stagedKeys.some((key) => key.includes('mts') && key.includes('ts')))
        assert(stagedKeys.some((key) => key.includes('md')))
        assert.equal(readText('package.json').includes('prettier'), false)
        assert.equal(readText('package.json').includes('remark'), false)
    })

    it('keeps a runnable Jest 30 test framework configuration', () => {
        assert(pkg.devDependencies.jest, '^30.')
        assert(pkg.devDependencies['babel-jest'], '^30.')
        assert.equal(pkg.devDependencies.vitest, undefined)
        assert(pkg.scripts['test:node'].includes('jest'))
        assert.equal(fs.existsSync(path.join(rootDir, 'jest.config.cjs')), true)
        const jestConfig = require(path.join(rootDir, 'jest.config.cjs'))
        assert.equal(jestConfig.testEnvironment, 'node')
        assert.equal(jestConfig.moduleNameMapper['^cheerio$'], '<rootDir>/jest-cheerio-shim.cjs')
    })
})

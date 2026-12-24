import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { execFileSync } from 'child_process'
import { pathToFileURL } from 'url'

const rootDir = path.resolve(__dirname, '..')
const pkg = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'),
)
const distDir = path.join(rootDir, 'dist')

const buildSyntheticHtml = () => `<!DOCTYPE html>
<html>
  <head>
    <title>Build Artifact Smoke</title>
    <meta property="og:title" content="Build Artifact Smoke">
    <meta property="og:description" content="Synthetic fixture for built bundles">
  </head>
  <body>
    <article>
      <h1>Build Artifact Smoke</h1>
      ${'<p>Build artifact smoke paragraph with enough words for extraction and word counting.</p>'.repeat(12)}
    </article>
  </body>
</html>`

const assertParsedResult = (result) => {
    assert.equal(result.title, 'Build Artifact Smoke')
    assert(result.content)
    assert(result.content.includes('Build artifact smoke paragraph'))
    assert(result.word_count > 20)
}

describe('modernized build artifacts', () => {
    it('uses tsdown instead of legacy tsup configuration', () => {
        assert.equal(fs.existsSync(path.join(rootDir, 'tsdown.config.mts')), true)
        assert.equal(fs.existsSync(path.join(rootDir, 'tsup.config.ts')), false)
        assert.equal(pkg.scripts.build, 'tsdown')
        assert.equal(pkg.devDependencies.tsdown, '^0.23.12')
        assert.equal(pkg.devDependencies.tsup, undefined)

        const tsdownConfig = fs.readFileSync(
            path.join(rootDir, 'tsdown.config.mts'),
            'utf8',
        )
        assert(tsdownConfig.includes('format: [\'cjs\', \'esm\']'))
        assert(tsdownConfig.includes('alwaysBundle: [\'difflib\']'))
        assert(tsdownConfig.includes('dts: true'))
        assert(tsdownConfig.includes('sourcemap: true'))
        assert(tsdownConfig.includes('shims: true'))
        assert(tsdownConfig.includes('treeshake: true'))
    })

    it('emits CJS/ESM bundles, declarations and sourcemaps with existing export names', () => {
        const artifacts = [
            'dist/mercury.cjs',
            'dist/mercury.cjs.map',
            'dist/mercury.mjs',
            'dist/mercury.mjs.map',
            'dist/mercury.d.ts',
            'dist/mercury.d.mts',
        ]
        artifacts.forEach((file) => {
            assert.equal(fs.existsSync(path.join(rootDir, file)), true, `missing ${file}`)
        })

        assert.equal(fs.existsSync(path.join(distDir, 'mercury.d.cts')), false)

        assert.equal(pkg.main, './dist/mercury.cjs')
        assert.equal(pkg.module, './dist/mercury.mjs')
        assert.equal(pkg.types, './dist/mercury.d.ts')
        assert.equal(pkg.exports['./package.json'], './package.json')

        const exportTargets = [
            pkg.main,
            pkg.module,
            pkg.types,
            pkg.exports['.'].import.types,
            pkg.exports['.'].import.default,
            pkg.exports['.'].require.types,
            pkg.exports['.'].require.default,
            pkg.exports['.'].default,
        ]
        exportTargets.forEach((target) => {
            assert.equal(
                fs.existsSync(path.join(rootDir, target)),
                true,
                `missing exports target ${target}`,
            )
        })

        assert(fs.readFileSync(path.join(distDir, 'mercury.d.ts'), 'utf8').includes('export = Parser'))
        assert(
            fs
                .readFileSync(path.join(distDir, 'mercury.d.mts'), 'utf8')
                .includes('export { Parser as default }'),
        )
    })

    it('CJS bundle exposes Parser API and parses synthetic HTML offline', async () => {
        const module = require(path.join(distDir, 'mercury.cjs'))
        const Parser = module.default || module

        assert.equal(typeof Parser.parse, 'function')
        assert.equal(typeof Parser.fetchResource, 'function')
        assert.equal(typeof Parser.addExtractor, 'function')
        assert.equal(typeof Parser.browser, 'boolean')

        const result = await Parser.parse('https://example.com/build-cjs', {
            html: buildSyntheticHtml(),
            fallback: true,
            fetchAllPages: false,
        })
        assertParsedResult(result)
    })

    it('ESM bundle parses synthetic HTML with native ESM loader', () => {
        const esmUrl = pathToFileURL(path.join(distDir, 'mercury.mjs')).href
        const script = `
      import Parser from ${JSON.stringify(esmUrl)};
      const html = process.env.SMOKE_HTML;
      const result = await Parser.parse('https://example.com/build-esm', {
        html,
        fallback: true,
        fetchAllPages: false,
      });
      console.log(JSON.stringify({
        title: result.title,
        content: result.content,
        word_count: result.word_count,
        hasParse: typeof Parser.parse === 'function',
      }));
    `
        const stdout = execFileSync(
            process.execPath,
            ['--input-type=module', '-e', script],
            {
                cwd: rootDir,
                encoding: 'utf8',
                env: { ...process.env, SMOKE_HTML: buildSyntheticHtml() },
            },
        )
        const result = JSON.parse(stdout.trim())
        assert.equal(result.hasParse, true)
        assertParsedResult(result)
    })

    it('CLI reports package version and prints usage without network access', () => {
        const cliPath = path.join(rootDir, 'cli.js')
        const version = execFileSync(process.execPath, [cliPath, '--version'], {
            cwd: rootDir,
            encoding: 'utf8',
        }).trim()
        assert.equal(version, pkg.version)

        const usage = execFileSync(process.execPath, [cliPath], {
            cwd: rootDir,
            encoding: 'utf8',
        })
        assert(usage.includes('Usage:'))
        assert(usage.includes('postlight-parser'))
    })

    it('runs the offline smoke:build script against built artifacts', () => {
        const output = execFileSync(
            process.execPath,
            [path.join(rootDir, 'scripts/smoke-build.mjs')],
            { cwd: rootDir, encoding: 'utf8' },
        )
        assert(output.includes('build smoke passed: cjs, esm, cli'))
    })
})

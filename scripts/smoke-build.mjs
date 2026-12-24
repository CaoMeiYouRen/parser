/* eslint-disable no-console, import/no-dynamic-require */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'))

const articleHtml = `<!DOCTYPE html>
<html>
  <head>
    <title>Build Smoke Article</title>
    <meta property="og:title" content="Build Smoke Article">
    <meta property="og:description" content="Smoke test description">
  </head>
  <body>
    <article>
      <h1>Build Smoke Article</h1>
      ${'<p>Build smoke test paragraph with enough words for content extraction and word counting.</p>'.repeat(12)}
    </article>
  </body>
</html>`

const artifacts = [
  'dist/mercury.cjs',
  'dist/mercury.mjs',
  'dist/mercury.d.cts',
  'dist/mercury.d.mts',
]
artifacts.forEach(file => {
  assert.equal(fs.existsSync(path.join(rootDir, file)), true, `missing build artifact: ${file}`)
})
assert.equal(fs.existsSync(path.join(rootDir, pkg.types)), true, `missing types entry: ${pkg.types}`)

async function verifyParser(label, module) {
  const Parser = module.default || module
  assert.equal(typeof Parser.parse, 'function', `${label} build does not export Parser.parse`)
  const result = await Parser.parse('https://example.com/build-smoke', {
    html: articleHtml,
    fallback: true,
    fetchAllPages: false,
  })
  assert.equal(result.title, 'Build Smoke Article', `${label} title mismatch`)
  assert(result.content && result.content.includes('Build smoke test paragraph'), `${label} content missing`)
  assert(result.word_count > 20, `${label} word_count too small`)
}

await verifyParser('cjs', require(pkg.name))
await verifyParser('esm', await import(pkg.name))

const cliVersion = execFileSync(process.execPath, [path.join(rootDir, 'cli.js'), '--version'], {
  encoding: 'utf8',
}).trim()
assert.equal(cliVersion, pkg.version, 'cli --version mismatch')
console.log('build smoke passed: cjs, esm, cli')

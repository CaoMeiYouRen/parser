import { defineConfig } from 'tsdown'

export default defineConfig({
    platform: 'node',
    target: 'node20',
    entry: ['src/mercury.js'],
    outDir: 'dist',
    format: ['cjs', 'esm'],
    fixedExtension: true, // 输出 .cjs / .mjs，与 package.json exports 对齐
    hash: false,
    nodeProtocol: true,
    sourcemap: true,
    clean: true,
    dts: true,
    minify: false,
    shims: true,
    treeshake: true,
    deps: {
        alwaysBundle: ['difflib'],
    },
})

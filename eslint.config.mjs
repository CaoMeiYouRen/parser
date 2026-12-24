import { defineConfig, globalIgnores } from 'eslint/config'
import cmyr from 'eslint-config-cmyr'

export default defineConfig([
    globalIgnores([
        'fixtures/**',
        'dist',
        'node_modules',
        'coverage',
        'build',
        'tmp',
        'test-output.json',
    ]),
    cmyr,
    {
        rules: {
            // CLI/测试脚本与历史工具链保留 console 输出；历史解析正则含控制字符（旧配置同样关闭）
            'no-console': 0,
            'no-control-regex': 0,
        },
    },
])

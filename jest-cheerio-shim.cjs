const path = require('node:path')

// cheerio 1.2 只提供具名导出（没有 default），而仓库内测试沿用 `import cheerio from 'cheerio'`。
// 这里仅用于 Jest 环境，把模块包装成 default 导出，避免逐个改动历史测试文件。
const realCheerio = require(path.join(__dirname, 'node_modules', 'cheerio'))

// cheerio 1.x 默认按完整文档解析（会补上 html/head/body），而仓库历史片段测试依赖不带包装的 fragment 行为。
// 仅在 Jest 中：未显式传 isDocument 时，对明显是完整文档（包含 html/head）的输入保持文档模式，其余按 fragment 解析。
function load(content, options, isDocument) {
  let documentMode = isDocument
  if (documentMode === undefined) {
    const source = Buffer.isBuffer(content) ? content.toString('utf8') : content
    documentMode =
      typeof source === 'string' && /<(?:html|head|body)[\s>]/i.test(source)
  }
  return realCheerio.load(
    content,
    Object.assign({ scriptingEnabled: false }, options),
    documentMode
  )
}

module.exports = {
  __esModule: true,
  default: Object.assign({}, realCheerio, { load }),
}

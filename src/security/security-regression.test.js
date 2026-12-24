import assert from 'assert';
import fs from 'fs';
import path from 'path';

import * as cheerioModule from 'cheerio';

import Parser from '@/mercury';
import { makeLinksAbsolute } from '@/utils/dom';

const cheerio = cheerioModule.default || cheerioModule;
function readPackageJson(pkgJsonPath) {
  const realPath = fs.realpathSync(pkgJsonPath);
  return { pkg: JSON.parse(fs.readFileSync(realPath, 'utf8')), path: realPath };
}

function findDependencyPackage(fromPackageJson, name) {
  const fromDir = path.dirname(fromPackageJson);
  const parentDir = path.dirname(fromDir);
  const candidates = [
    path.join(fromDir, 'node_modules', name, 'package.json'),
    path.join(parentDir, 'node_modules', name, 'package.json'),
    path.join(parentDir, name, 'package.json'),
    path.join(process.cwd(), 'node_modules', name, 'package.json'),
  ];

  const found = candidates.find(candidate => fs.existsSync(candidate));
  if (!found) {
    throw new Error(`cannot resolve ${name} from ${fromPackageJson}`);
  }

  return readPackageJson(found);
}

function toVersionParts(version) {
  return version
    .replace(/^v/, '')
    .split('-')[0]
    .split('.')
    .map(Number);
}

function gte(version, minimum) {
  const a = toVersionParts(version);
  const b = toVersionParts(minimum);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) {return a[i] > b[i];}
  }
  return true;
}

describe('security and dependency regressions', () => {
  it('resolves affected runtime dependency chain to patched versions', () => {
    const cheerioPkg = readPackageJson(
      path.join(process.cwd(), 'node_modules', 'cheerio', 'package.json')
    );
    assert(gte(cheerioPkg.pkg.version, '1.2.0'));

    const domutilsPkg = findDependencyPackage(cheerioPkg.path, 'domutils');
    assert(gte(domutilsPkg.pkg.version, '4.1.2'));

    const parse5Pkg = findDependencyPackage(cheerioPkg.path, 'parse5');
    assert(gte(parse5Pkg.pkg.version, '8.1.1'));

    const cheerioSelectPkg = findDependencyPackage(
      cheerioPkg.path,
      'cheerio-select'
    );
    const cssSelectPkg = findDependencyPackage(cheerioSelectPkg.path, 'css-select');
    const htmlparser2Pkg = findDependencyPackage(cheerioPkg.path, 'htmlparser2');

    // cheerio 的选择器链与 htmlparser2 也必须统一解析到 domutils 4.x
    [
      ['cheerio', cheerioPkg],
      ['cheerio-select', cheerioSelectPkg],
      ['css-select', cssSelectPkg],
      ['htmlparser2', htmlparser2Pkg],
    ].forEach(([name, pkg]) => {
      const resolved = findDependencyPackage(pkg.path, 'domutils');
      assert(
        gte(resolved.pkg.version, '4.1.2'),
        `${name} resolved domutils ${resolved.pkg.version}`
      );
    });
  });

  it('still parses HTML and extracts article content after dependency upgrade', async () => {
    const paragraphs = `
      <p>Security updates should preserve readable content extraction for every article.</p>
      <p>This paragraph contains enough words to be recognized as the main article body.</p>
      <p>The parser keeps headings, links, lists and paragraphs while stripping scripts.</p>
      <p>Links such as <a href="/news/next">this one</a> are converted to absolute URLs.</p>
      <p>Repeated paragraphs help the content scoring algorithm pick the right container.</p>
    `.repeat(8);

    const html = `<!DOCTYPE html>
      <html>
        <head>
          <title>Dependency Security Update</title>
          <meta property="og:title" content="Dependency Security Update">
          <meta name="dc.creator" content="Security Team">
          <meta property="og:description" content="A short description of the article.">
        </head>
        <body>
          <article class="article-body">
            <h1>Dependency Security Update</h1>
            ${paragraphs}
          </article>
        </body>
      </html>`;

    const result = await Parser.parse('https://example.com/news/security-update', {
      html,
      fallback: true,
      fetchAllPages: false,
    });

    assert.equal(result.error, undefined);
    assert.equal(result.title, 'Dependency Security Update');
    assert.equal(result.author, 'Security Team');
    assert(result.content);
    assert(result.content.includes('Security updates should preserve readable content'));
    assert(result.content.includes('Links such as'));
    assert(result.word_count > 20);
  });

  it('handles malformed urls and malicious markup without throwing', async () => {
    const $ = cheerio.load(
      '<div id="root"><a href="mw-data:TemplateStyles:r879151008">x</a><a href="/ok">y</a></div>',
      { scriptingEnabled: false }
    );

    assert.doesNotThrow(() => {
      makeLinksAbsolute($('#root'), $, 'https://example.com/page');
    });
    assert.equal(
      $('#root a')
        .eq(0)
        .attr('href'),
      'mw-data:TemplateStyles:r879151008'
    );
    assert.equal(
      $('#root a')
        .eq(1)
        .attr('href'),
      'https://example.com/ok'
    );

    const paragraphs = '<p>Article text remains available after cleaning malicious content.</p>'.repeat(
      20
    );
    const maliciousHtml = `<!DOCTYPE html><html><head><title>Malicious Input</title></head><body><article><h1>Malicious Input</h1>${paragraphs}<script>window.__xss = true</script><style>body{display:none}</style><a href="javascript:alert(1)">bad link</a><a href="mw-data:foo:bar">broken link</a></article></body></html>`;

    const result = await Parser.parse('https://example.com/news/malicious', {
      html: maliciousHtml,
      fallback: true,
      fetchAllPages: false,
    });

    assert.equal(result.error, undefined);
    assert(result.content);
    assert.equal(/<script/i.test(result.content), false);
    assert.equal(/<style/i.test(result.content), false);
    assert(result.content.includes('Article text remains available'));
  });

  it('parses deeply nested documents without overflowing or hanging', () => {
    const depth = 500;
    const html = `<html><body>${'<div>'.repeat(depth)}<p>deep</p>${'</div>'.repeat(
      depth
    )}</body></html>`;
    const $ = cheerio.load(html, { scriptingEnabled: false });

    assert.equal($('p').text(), 'deep');
    assert.equal($('html body div').length, depth);
    assert.equal($('body').find('p').text(), 'deep');
  });

  it('supports modern selectors and noscript parsing used by the parser', () => {
    const $ = cheerio.load(
      '<div id="a" class="x"><p data-k="1">Hello <b>world</b></p><noscript><img src="/lazy.jpg"></noscript></div>',
      { scriptingEnabled: false }
    );

    assert.equal($('#a p[data-k="1"]').text(), 'Hello world');
    assert.equal($('div.x > p:first-child b').text(), 'world');
    assert.equal($('noscript img').attr('src'), '/lazy.jpg');
  });
});

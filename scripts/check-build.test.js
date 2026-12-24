/* eslint-disable global-require, no-undef */
import assert from 'assert';

const ParserModule = require('../dist/mercury.cjs');

const Parser = ParserModule.default || ParserModule;

describe('Is Mercury build working', () => {
  it('extracts content from the built CJS bundle with a synthetic fixture', async () => {
    const html = `<!DOCTYPE html>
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
      </html>`;

    const result = await Parser.parse('https://example.com/build-smoke', {
      html,
      fallback: true,
      fetchAllPages: false,
    });

    assert.equal(result.title, 'Build Smoke Article');
    assert(
      result.content &&
        result.content.includes('Build smoke test paragraph')
    );
    assert(result.word_count > 20);
  });
});

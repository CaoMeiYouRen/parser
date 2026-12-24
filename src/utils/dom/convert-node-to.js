import { getAttrs } from '@/utils/dom';

export default function convertNodeTo($node, $, tag = 'p') {
  const node = $node.get(0);
  if (!node) {
    return $;
  }
  const attrs = getAttrs(node) || {};
  const $replacement = $(`<${tag}></${tag}>`);

  Reflect.ownKeys(attrs).forEach(key => {
    $replacement.attr(key, attrs[key]);
  });

  if ($.browser && node.tagName.toLowerCase() === 'noscript') {
    // In the browser, the contents of noscript tags aren't rendered, therefore
    // transforms on the noscript tag (commonly used for lazy-loading) don't work
    // as expected. This test case handles that.
    $replacement.text($node.text());
  } else {
    $replacement.append($node.contents());
  }

  $node.replaceWith($replacement);
  return $;
}

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageSnapshot } from './helpers/snapshot.ts';

test('keeps visible text and content attributes, drops scripts and styles', () => {
  const html =
    '<html><head><title>Т</title><meta name="description" content="Опис"><style>.a{}</style></head>' +
    '<body><script>var x="ні"</script><a href="#support" aria-label="Підтримати">Підтримати&nbsp;фонд</a>' +
    '<img src="/_astro/a.123.webp" alt="Фото"><!-- коментар --></body></html>';
  assert.equal(
    pageSnapshot(html),
    ['TITLE Т', 'META description Опис', '@href #support', '@aria-label Підтримати', 'Підтримати фонд', '@alt Фото'].join('\n'),
  );
});

test('decodes entities and collapses whitespace', () => {
  assert.equal(pageSnapshot('<p>  a &amp;\n  b &#8212; &quot;c&quot; </p>'), 'a & b — "c"');
});

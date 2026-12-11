// A plain-text view of a built page: visible text plus the attributes that carry content.
// Used to prove that moving content into JSON leaves the page unchanged.

const ATTRS = [
  'href',
  'alt',
  'aria-label',
  'title',
  'data-pdf',
  'data-pdf-title',
  'data-pdf-folder',
  'data-copy',
  'data-caption',
  'data-filter',
  'data-tags',
];

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITIES[e.toLowerCase()] ?? m;
  });

const clean = (s: string) => decode(s).replace(/\s+/g, ' ').trim();

export function pageSnapshot(html: string): string {
  const src = html
    .replace(/\r\n/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[\s\S]*?<\/style>/gi, '');
  const lines: string[] = [];

  const title = src.match(/<title>([\s\S]*?)<\/title>/i);
  if (title) lines.push(`TITLE ${clean(title[1])}`);
  const meta = src.match(/<meta\s[^>]*name="description"[^>]*>/i)?.[0].match(/content="([^"]*)"/i);
  if (meta) lines.push(`META description ${clean(meta[1])}`);

  const bodyStart = src.search(/<body\b/i);
  const body = bodyStart >= 0 ? src.slice(bodyStart) : src.replace(/<head\b[\s\S]*?<\/head>/i, '');

  for (const [token] of body.matchAll(/<[^>]+>|[^<]+/g)) {
    if (token[0] === '<') {
      if (token[1] === '/' || token[1] === '!') continue;
      for (const [, name, value] of token.matchAll(/\s([a-z-]+)="([^"]*)"/gi)) {
        if (ATTRS.includes(name.toLowerCase())) lines.push(`@${name.toLowerCase()} ${clean(value)}`);
      }
    } else {
      const text = clean(token);
      if (text) lines.push(text);
    }
  }
  return lines.join('\n');
}

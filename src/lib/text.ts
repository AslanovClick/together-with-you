// Text from the admin: only **bold** is allowed, everything else is shown as typed.

// The admin's rich text editor escapes markdown punctuation with a backslash ("1\." or "\*")
const unescapeMarkdown = (s: string) => s.replace(/\\([!-/:-@[-`{-~])/g, '$1');
// The editor may store characters as HTML entities; decode them so escapeHtml doesn't show "&amp;amp;"
const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
const decodeEntities = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] !== '#') return entities[e.toLowerCase()] ?? m;
    const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
  });
const normalize = (s: string) => decodeEntities(unescapeMarkdown(s.replace(/\s*\n\s*/g, ' ').trim()));
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** HTML for `set:html`: odd parts of the "**" split are the bold ones */
export function rich(text: string): string {
  return normalize(text)
    .split('**')
    .map((part, i) => (i % 2 ? `<strong>${escapeHtml(part)}</strong>` : escapeHtml(part)))
    .join('');
}

/** The mission sentence: the bold phrase gets a highlight, the last word carries the flag */
export function splitMission(text: string): { before: string; mark: string; after: string; last: string } {
  // Only the first bold phrase is highlighted; later ** marks are dropped, their text kept
  const [head, mark = '', ...more] = normalize(text).split('**');
  const tail = more.join('');
  const hasMark = text.includes('**');
  const rest = (hasMark ? tail : head).trimEnd();
  const cut = rest.lastIndexOf(' ');
  const after = cut >= 0 ? rest.slice(0, cut).trimEnd() : '';
  const last = cut >= 0 ? rest.slice(cut + 1) : rest;
  return hasMark ? { before: head.trimEnd(), mark, after, last } : { before: after, mark: '', after: '', last };
}

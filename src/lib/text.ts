// Text from the admin: only **bold** is allowed, everything else is shown as typed.

// The admin's rich text editor escapes markdown punctuation with a backslash ("1\." or "\*")
const unescapeMarkdown = (s: string) => s.replace(/\\([!-/:-@[-`{-~])/g, '$1');
const normalize = (s: string) => unescapeMarkdown(s.replace(/\s*\n\s*/g, ' ').trim());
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
  const [head, mark = '', tail = ''] = normalize(text).split('**');
  const hasMark = text.includes('**');
  const rest = (hasMark ? tail : head).trimEnd();
  const cut = rest.lastIndexOf(' ');
  const after = cut >= 0 ? rest.slice(0, cut).trimEnd() : '';
  const last = cut >= 0 ? rest.slice(cut + 1) : rest;
  return hasMark ? { before: head.trimEnd(), mark, after, last } : { before: after, mark: '', after: '', last };
}

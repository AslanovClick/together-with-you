import type { RoleAction } from '../data/options.ts';

/** `tel:` link: keeps only digits and the leading plus. */
export function phoneHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function mailto(email: string, subject?: string): string {
  return subject ? `mailto:${email}?subject=${encodeURIComponent(subject)}` : `mailto:${email}`;
}

export function findInstagramUrl(socials: { icon: string; url?: string }[]): string | undefined {
  return socials.find((s) => s.icon === 'instagram' && s.url)?.url;
}

const projectLinkDefaults: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', other: 'Посилання' };

/** Button text of a project link: the editor's label, else a default by kind. */
export function projectLinkLabel(link: { kind: string; label?: string }): string {
  return link.label ?? projectLinkDefaults[link.kind] ?? projectLinkDefaults.other;
}

/** Where a «Долучайтеся» card button leads; undefined hides the button. */
export function roleHref(
  role: { action: RoleAction; emailSubject?: string; url?: string },
  ctx: { email: string; instagram?: string },
): string | undefined {
  switch (role.action) {
    case 'support':
      return '#support';
    case 'link':
      return role.url;
    case 'email':
      return mailto(ctx.email, role.emailSubject);
    case 'instagram':
      return ctx.instagram;
  }
}

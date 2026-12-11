// Shapes of the editable content in src/content/*.json (one schema per file).
// The site build parses every file with these, so a broken edit fails the build with a clear message.
// No .transform()/.default(): tests/admin-config.test.ts walks these schemas to match the admin fields.
import { z } from 'astro/zod';
import { accents, cardIcons, projectLinkKinds, socialIcons } from './options.ts';

/** An image uploaded through the admin: always lands in src/assets/media. */
export const imagePath = z.string().regex(/^\/src\/assets\/media\/[^/]+\.(jpe?g|png|webp|avif)$/i);
/** A PDF uploaded through the admin: served from public/docs. */
export const pdfPath = z.string().regex(/^\/docs\/[^/]+\.pdf$/i);
export const httpsUrl = z.string().regex(/^https:\/\/\S+$/);
const text = z.string().min(1);

export const sectionHead = z.object({ eyebrow: text, title: text, lead: text.optional() });

/** Lists whose layout is drawn for an exact number of items. */
export const fixedCounts = {
  'audiences.items': 5,
  'stats.items': 6,
  'growth.team': 3,
  'growth.capacity': 4,
  'join.roles': 4,
} as const;

const general = z.object({
  seoTitle: text,
  org: z.object({
    name: text,
    shortLegalName: text,
    description: text,
    edrpou: text,
    phone: text,
    email: z.email(),
    address: text,
    addressShort: text,
    location: text,
    mapUrl: httpsUrl,
  }),
  socials: z.array(z.object({ name: text, icon: z.enum(socialIcons), url: httpsUrl.optional() })),
  nav: z.object({
    about: text.max(20),
    directions: text.max(20),
    projects: text.max(20),
    news: text.max(20),
    contacts: text.max(20),
  }),
  cta: z.object({ support: text.max(20), supportShort: text.max(20) }),
});

const footer = z.object({
  sectionsTitle: text.max(20),
  documentsLink: text.max(30),
  contactsTitle: text.max(20),
  privacy: z.object({ label: text.max(40), url: httpsUrl.optional(), pdf: pdfPath.optional() }),
});

const hero = z.object({
  titleLine1: text,
  titleLine2: text,
  lead: text,
  ctaJoin: text.max(20),
  note: z.object({ number: text.max(10), text: text.max(30) }),
  photoAlt: text,
  photos: z.object({
    main: z.array(imagePath).min(1),
    small: z.array(imagePath).min(1),
    tiny: z.array(imagePath).min(1),
  }),
});

const about = z.object({
  eyebrow: text,
  title: text,
  lead: text,
  thesis: text,
  cta: text.max(30),
  moreTitle: text.max(30),
  more: z.array(text),
  team: z.object({
    photo: imagePath,
    alt: text,
    people: z.array(z.object({ name: text.max(10), role: text.max(30) })),
  }),
  missionLabel: text,
  mission: text,
});

const card = (titleMax: number) =>
  z.object({ title: text.max(titleMax), text, icon: z.enum(cardIcons), accent: z.enum(accents) });

const audiences = z.object({
  head: sectionHead,
  items: z.array(card(60)).length(fixedCounts['audiences.items']),
});

const directions = z.object({
  head: sectionHead,
  items: z.array(card(40)).min(1),
});

const stats = z.object({
  head: sectionHead,
  items: z
    .array(
      z.object({
        value: z.number().int().min(0),
        suffix: z.string().max(10).optional(),
        label: text.max(60),
        note: z.boolean().optional(),
        accent: z.enum(accents),
      }),
    )
    .length(fixedCounts['stats.items']),
  note: text,
});

const projectLink = z
  .object({ kind: z.enum(projectLinkKinds), label: text.max(30).optional(), url: httpsUrl })
  .superRefine((link, ctx) => {
    if (link.kind === 'other' && !link.label) ctx.addIssue({ code: 'custom', path: ['label'], message: 'Вкажіть підпис для посилання' });
  });

const projects = z.object({
  head: sectionHead,
  items: z.array(
    z.object({
      title: text.max(110),
      year: z.number().int().min(2000).max(2100),
      body: z.array(text).min(1),
      links: z.array(projectLink),
      image: imagePath,
    }),
  ),
});

const gallery = z.object({
  head: sectionHead,
  photos: z.array(z.object({ image: imagePath, caption: text.max(120).optional() })).min(1),
});

const capacityItem = z
  .object({ text, pdf: pdfPath.optional(), pdfTitle: text.max(50).optional() })
  .superRefine((item, ctx) => {
    if (item.pdf && !item.pdfTitle) ctx.addIssue({ code: 'custom', path: ['pdfTitle'], message: 'Вкажіть назву документа' });
  });

const growth = z.object({
  head: sectionHead,
  teamTitle: text.max(40),
  team: z
    .array(
      z.object({
        title: text.max(30),
        icon: z.enum(cardIcons),
        accent: z.enum(accents),
        items: z.array(text),
        shown: z.number().int().min(1).optional(),
        chips: z.boolean().optional(),
      }),
    )
    .length(fixedCounts['growth.team']),
  capacityTitle: text.max(40),
  capacity: z
    .array(
      z.object({
        title: text.max(30),
        icon: z.enum(cardIcons),
        accent: z.enum(accents),
        items: z.array(capacityItem),
        list: z.object({ title: text.max(30), items: z.array(text), note: text.optional() }).optional(),
      }),
    )
    .length(fixedCounts['growth.capacity']),
  docsTitle: text.max(40),
  docsLead: text,
  documents: z.array(
    z.object({ kind: text.max(20), title: text.max(50), meta: text.max(90), thumb: imagePath, pdf: pdfPath }),
  ),
  reportsTitle: text.max(40),
  reportsLead: text,
  reports: z.array(z.object({ year: text.max(10), pdf: pdfPath, thumb: imagePath, folderUrl: httpsUrl.optional() })),
});

export const schemas = { general, footer, hero, about, audiences, directions, stats, projects, gallery, growth };

export type Content = { [K in keyof typeof schemas]: z.infer<(typeof schemas)[K]> };

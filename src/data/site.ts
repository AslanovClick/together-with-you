// The landing content. Texts live in src/content/*.json (edited in the admin at /admin);
// this file checks them against src/data/schema.ts, turns image paths into Astro images
// and adds the few values that are computed rather than typed.
import { img } from './media';
import { schemas } from './schema';
import { findInstagramUrl, phoneHref, roleHref } from '../lib/links';
import generalData from '../content/general.json';
import footerData from '../content/footer.json';
import heroData from '../content/hero.json';
import aboutData from '../content/about.json';
import audiencesData from '../content/audiences.json';
import directionsData from '../content/directions.json';
import statsData from '../content/stats.json';
import projectsData from '../content/projects.json';
import galleryData from '../content/gallery.json';
import growthData from '../content/growth.json';
import partnersData from '../content/partners.json';
import supportData from '../content/support.json';
import newsData from '../content/news.json';
import joinData from '../content/join.json';

export type { Accent } from './options';
export type { Content } from './schema';

const general = schemas.general.parse(generalData);

export const seoTitle = general.seoTitle;
export const org = { ...general.org, phoneHref: phoneHref(general.org.phone) };
export const socials = general.socials ?? [];
export const instagramUrl = findInstagramUrl(socials);
export const cta = general.cta;
// Section anchors are fixed; the editor changes only the labels.
export const nav = [
  { label: general.nav.about, href: '#about' },
  { label: general.nav.directions, href: '#directions' },
  { label: general.nav.projects, href: '#projects' },
  { label: general.nav.news, href: '#news' },
  { label: general.nav.contacts, href: '#contacts' },
];
export const footer = schemas.footer.parse(footerData);

const heroJson = schemas.hero.parse(heroData);
const heroSet = (paths: string[]) => paths.map((p) => ({ src: img(p), alt: heroJson.photoAlt }));
export const hero = {
  ...heroJson,
  photos: {
    main: heroSet(heroJson.photos.main),
    small: heroSet(heroJson.photos.small),
    tiny: heroSet(heroJson.photos.tiny),
  },
};

const aboutJson = schemas.about.parse(aboutData);
export const about = { ...aboutJson, team: { ...aboutJson.team, photo: img(aboutJson.team.photo) } };

export const audiences = schemas.audiences.parse(audiencesData);
export const directions = schemas.directions.parse(directionsData);
export const stats = schemas.stats.parse(statsData);

const linkLabels = { instagram: 'Instagram', facebook: 'Facebook' } as const;
const projectsJson = schemas.projects.parse(projectsData);
// Shown in file order: the editor keeps the newest on top.
export const projects = {
  head: projectsJson.head,
  items: projectsJson.items.map((p) => ({
    ...p,
    image: img(p.image),
    links: (p.links ?? []).map((l) => ({ label: l.label ?? (l.kind === 'other' ? '' : linkLabels[l.kind]), url: l.url })),
  })),
};

const galleryJson = schemas.gallery.parse(galleryData);
export const gallery = {
  head: galleryJson.head,
  photos: galleryJson.photos.map((p, i) => ({
    src: img(p.image),
    alt: `Життя спільноти «Спільно з тобою», фото ${i + 1}`,
    caption: p.caption ?? '',
  })),
};

const growthJson = schemas.growth.parse(growthData);
// **…** in list items marks the key facts shown in bold; an item with a pdf gets a viewer button.
export const growth = {
  ...growthJson,
  capacity: growthJson.capacity.map((c) => ({ ...c, items: c.items ?? [] })),
  documents: growthJson.documents.map((d) => ({ ...d, thumb: img(d.thumb) })),
  reports: growthJson.reports.map((r) => ({ ...r, thumb: img(r.thumb) })),
};

const partnersJson = schemas.partners.parse(partnersData);
// scale: optical size fix (percent) for logos that look heavier than the rest at the same box
export const partners = {
  head: partnersJson.head,
  items: partnersJson.items.map((p) => ({ ...p, logo: img(p.logo) })),
};

export const support = schemas.support.parse(supportData);

const newsJson = schemas.news.parse(newsData);
export const news = {
  ...newsJson,
  posts: newsJson.posts.map((p) => ({ ...p, image: p.image ? img(p.image) : undefined })),
};

const joinJson = schemas.join.parse(joinData);
// A role whose button has nowhere to go (e.g. no Instagram in the socials) shows no button.
export const join = {
  ...joinJson,
  roles: joinJson.roles.map((r) => ({ ...r, href: roleHref(r, { email: org.email, instagram: instagramUrl }) })),
};

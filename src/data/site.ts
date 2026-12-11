// All landing content lives here. Texts follow the fund's "Текст на сайт" document word for word
// (only agreed typo fixes); `null` hides an item on the page.
import type { ImageMetadata } from 'astro';
import type { IconName } from './icons';
import { img } from './media';
import type { Accent } from './options';
import { schemas } from './schema';
import { findInstagramUrl, phoneHref } from '../lib/links';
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

const asset = (file: string) => img(`/src/assets/media/${file}`);
const logo = (slug: string) => asset(`partner-${slug}.png`);
const cover = (slug: string) => asset(`project-${slug}.jpg`);
const docThumb = (slug: string) => asset(`doc-${slug}.jpg`);

export type { Accent } from './options';

const general = schemas.general.parse(generalData);

export const seoTitle = general.seoTitle;
export const org = { ...general.org, phoneHref: phoneHref(general.org.phone) };
export const socials = general.socials;
export const instagramUrl = findInstagramUrl(socials);
export const cta = general.cta;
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
    links: p.links.map((l) => ({ label: l.label ?? (l.kind === 'other' ? '' : linkLabels[l.kind]), url: l.url })),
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
  documents: growthJson.documents.map((d) => ({ ...d, thumb: img(d.thumb) })),
  reports: growthJson.reports.map((r) => ({ ...r, thumb: img(r.thumb) })),
};

// scale: optical size fix for logos that look heavier than the rest at the same box
export const partners: { name: string; logo: ImageMetadata; scale?: number }[] = [
  { name: 'ІСАР Єднання', logo: logo('isar') },
  { name: 'Фонд Українських НУО', logo: logo('unf') },
  { name: 'Моє місто', logo: logo('moye-misto'), scale: 0.7 },
  { name: 'БФ «Єдність та сила»', logo: logo('unity-strength') },
  { name: 'ГО «БУР»', logo: logo('bur'), scale: 0.78 },
  { name: 'RAZOM for Ukraine', logo: logo('razom') },
  { name: 'Фонд громади Харкова «Толока»', logo: logo('toloka') },
  { name: 'ГО «Сьогодні про майбутнє»', logo: logo('spz') },
  { name: 'ГО «Український Червоний Хрест Лозівського району»', logo: logo('red-cross') },
  { name: 'БФ «Разом з Кернел»', logo: logo('razom-kernel') },
  { name: 'KERNEL', logo: logo('kernel') },
  { name: 'Лозівська молодіжна рада', logo: logo('youth-council') },
  { name: 'Лозівська міська територіальна громада', logo: logo('lozova') },
  { name: 'Управління культури Лозівської міської ради', logo: logo('culture') },
  { name: 'Урбанрух «У міста є Я»', logo: logo('urbanrukh') },
];

export const support = {
  // Payment forms; the amount is entered on the bank's page.
  payUrl: 'https://shorts.pb.ua/-/d74b2a5d',
  monoUrl: 'https://send.monobank.ua/jar/5QGGcD9GP6',
  requisites: [
    { label: 'Отримувач', value: 'БО «БФ «Спільно з тобою»' },
    { label: 'Код ЄДРПОУ', value: '45576917' },
    { label: 'Призначення платежу', value: 'Благодійний внесок на статутну діяльність' },
  ],
};

export type Post = {
  tag: string;
  title: string;
  text: string;
  date?: string;
  image?: ImageMetadata;
  url: string;
};

export const posts: Post[] = [
  {
    tag: 'Розвиток',
    title: 'Фонд успішно пройшов комплексну перевірку Philanthropy in Ukraine',
    text: 'Отримали сертифікат третього рівня та увійшли до каталогу перевірених організацій платформи.',
    date: 'Червень 2026',
    image: docThumb('certificate-philanthropy'),
    url: 'https://www.instagram.com/p/DZu0FPJt3T7/',
  },
  {
    tag: 'Ініціатива',
    title: '«Лиманівські оптимісти» відновили спортивний майданчик',
    text: 'Команда підлітків перемогла в пітчингу «Лідери та Лідерки змін» і впорядкувала територію майданчика для всього селища.',
    image: cover('optimists'),
    url: 'https://www.facebook.com/share/p/1BzTkiazjq/',
  },
  {
    tag: 'Для дорослих',
    title: '«Спільно тут»: пів року творчості й нових навичок',
    text: 'Цифрова грамотність, майстер-класи та активне дозвілля для жителів селища від 18 років.',
    image: cover('spilno-tut'),
    url: 'https://www.instagram.com/reel/DTVbItDiCgR/',
  },
];

// "Медіа про нас": the newest ones first
export const media: { source: string; title: string; url: string }[] = [
  { source: 'ТРК «Вектор»', title: 'Тренажери для всіх: у Лиманівці відкрили спортмайданчик', url: 'https://youtu.be/5Rm7ntGGo3Q' },
  { source: 'ТРК «Вектор»', title: 'БУРчик у Лиманівці: разом зробили простір безпечнішим', url: 'https://youtu.be/cc-U7vaBxQY' },
  { source: 'ТРК «Вектор»', title: 'У Лиманівці молодь презентувала власні проєкти на пітчингу', url: 'https://youtu.be/EUgId2SBgL4' },
  {
    source: 'ТРК «Лозова»',
    title: 'У Лиманівці волонтери допомагають дітям прикрашати селище, а літнім – користуватися гаджетами',
    url: 'https://www.facebook.com/share/v/1D96nQnWvr/',
  },
  {
    source: 'ТРК «Лозова»',
    title: 'Молодь з Лиманівки збирається через фестиваль ознайомити її мешканців з історією рідного селища.',
    url: 'https://www.facebook.com/share/v/1CJwWKtRU8/',
  },
  {
    source: 'ТРК «Вектор»',
    title: 'Традиції, єдність і розвиток: як молодь Лиманівки провела свято Івана Купала',
    url: 'https://youtu.be/XNduhQqqcv4',
  },
  {
    source: 'Хмарочос',
    title: 'Урбанрух «У міста є Я» провів V хвилю конкурсу урбаністичних проєктів серед підлітків',
    url: 'https://hmarochos.kiev.ua/2026/06/25/urbanruh-u-mista-ye-ya-proviv-v-hvylyu-konkursu-urbanistychnyh-proyektiv-sered-pidlitkiv/',
  },
  { source: 'Медіа «#ШоТам»', title: 'Як переселенка створила хаб для дітей в Лозівській громаді', url: 'https://www.youtube.com/watch?v=n3MzhEai69Q' },
  {
    source: '24 канал',
    title: 'Дають можливість бути дітьми: жінки-переселенки створили благодійний фонд на Харківщині',
    url: 'https://24tv.ua/trends24/harkivskiy-oblasti-zrobili-hab-dlya-ditey-yak-vin-pratsyuye_n2642458',
  },
  {
    source: 'Слобідський край',
    title: 'Знайти себе і повірити у власні сили: на Харківщині переселенки змінюють життя дітей ВПО',
    url: 'https://www.slk.kh.ua/oblast-online/lozivskij-rajon/ritm-uspihu-ak-pereselenki-dopomagaut-ditam-lozivskoi-gromadi-rozvivati-vminna-ta-navicki.html',
  },
  {
    source: 'Медіа «Люк»',
    title: 'Жіноче здоров’я, культура і андеграунд, простір для підлітків, спорт. Які харківські проєкти отримали дофінансування завдяки програмі від «Моє місто»',
    url: 'https://lyuk.media/news/business-support/',
  },
  {
    source: 'ТРК «Лозова»',
    title: 'У селищі Лиманівка Лозівської громади відкрили оновлений молодіжний простір',
    url: 'https://youtu.be/1CrSIHnxP20',
  },
  { source: 'ТРК «Вектор»', title: 'Соціальний проєкт для дітей Лозівщини від БФ «Спільно з тобою»', url: 'https://youtu.be/LaiDrhdu5xg' },
  { source: 'ТРК «Вектор»', title: 'Завдяки волонтерам у Смирнівці з’явився новий молодіжний простір', url: 'https://youtu.be/knsqbXjzguY' },
  {
    source: 'Лозівська міська територіальна громада',
    title: 'У Лиманівці встановлено Серце для збору пластикових кришечок, а Новоіванівський старостинський округ долучився до екоініціативи!',
    url: 'https://www.facebook.com/share/p/1B9FW1o3rN/',
  },
  { source: 'Радіо «Терра»', title: 'Де в Лозівській громаді добре?', url: 'https://www.facebook.com/share/v/1Z1K1gyFSY/' },
  { source: 'ТРК «Вектор»', title: 'У Лиманівці продовжує роботу простір «Спільно з тобою»', url: 'https://www.facebook.com/share/v/1cwg4n5CHW/' },
  { source: 'ТРК «Вектор»', title: 'Ініціатива молоді: у Лиманівці хочуть облаштувати спортмайданчик', url: 'https://youtu.be/UxTIIH753PQ' },
];

export const roles: { title: string; text: string; cta: string; href: string; icon: IconName; accent: Accent }[] = [
  {
    title: 'Учасник чи учасниця',
    text: 'Приходьте на заходи, майстер-класи та зустрічі у просторі — для будь-якого віку.',
    cta: 'Стежити за анонсами',
    href: instagramUrl ?? '#contacts',
    icon: 'smiley',
    accent: 'yellow',
  },
  {
    title: 'Волонтер',
    text: 'Допомагайте з подіями, толоками та ініціативами — скільки маєте часу.',
    cta: 'Стати волонтером',
    href: `mailto:${org.email}?subject=${encodeURIComponent('Хочу стати волонтером')}`,
    icon: 'heartHalf',
    accent: 'coral',
  },
  {
    title: 'Партнер',
    text: 'Створюймо разом проєкти для громади — для бізнесу, організацій та донорів.',
    cta: 'Стати партнером',
    href: `mailto:${org.email}?subject=${encodeURIComponent('Партнерство з фондом')}`,
    icon: 'buildings',
    accent: 'violet',
  },
  {
    title: 'Благодійник',
    text: 'Підтримайте роботу фонду благодійним внеском.',
    cta: 'Підтримати фонд',
    href: '#support',
    icon: 'handHeart',
    accent: 'blue',
  },
];

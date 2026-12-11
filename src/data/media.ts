import type { ImageMetadata } from 'astro';

// Every content image lives in src/assets/media; the content stores its path from the repo root,
// e.g. "/src/assets/media/hero-14.jpg", which is exactly the glob key below.
const files = import.meta.glob<ImageMetadata>('/src/assets/media/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}', {
  eager: true,
  import: 'default',
});

export function img(path: string): ImageMetadata {
  const file = files[path];
  if (!file) throw new Error(`Image not found in src/assets/media: ${path}`);
  return file;
}

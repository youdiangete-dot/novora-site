import type { MetadataRoute } from 'next';

const BASE = 'https://www.novora.design';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '/',
    '/zh-TW',
    '/studio',
    '/zh-TW/studio',
    '/membership',
    '/zh-TW/membership',
    '/design/start',
    '/zh-TW/design/start',
    '/design/pro-cad',
    '/zh-TW/design/pro-cad',
    '/terms',
  ];
  return paths.map((path) => ({
    url: `${BASE}${path}`,
    changeFrequency: 'weekly',
    priority: path === '/' || path === '/studio' ? 1 : 0.7,
  }));
}

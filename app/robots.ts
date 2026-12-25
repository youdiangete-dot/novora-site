import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/zh-TW', '/studio', '/zh-TW/studio', '/membership', '/zh-TW/membership', '/design/pro-cad', '/zh-TW/design/pro-cad', '/terms', '/zh-TW/terms'],
      disallow: ['/admin/', '/api/', '/design/preview/', '/zh-TW/design/preview/', '/share/', '/zh-TW/share/'],
    },
    sitemap: 'https://www.novora.design/sitemap.xml',
  };
}

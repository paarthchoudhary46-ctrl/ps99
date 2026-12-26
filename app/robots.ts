import type { MetadataRoute } from 'next';
import { SITE_ORIGIN } from '@/lib/seo';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin/', '/account/', '/api/'] }, { userAgent: ['GPTBot', 'CCBot', 'ClaudeBot', 'Bytespider'], disallow: '/' }],
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}

export const SITE_NAME = 'PS99 Values';
export const SITE_DESCRIPTION =
  'Fast, clean Pet Simulator 99 values: item values, trade calculator, codes, guides, videos and official updates.';
export const SITE_URL: string = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const NAV_LINKS: { label: string; href: string }[] = [
  { label: 'Home', href: '/' },
  { label: 'Values', href: '/values' },
  { label: 'Calculator', href: '/calculator' },
  { label: 'Codes', href: '/codes' },
  { label: 'Guides', href: '/guides' },
  { label: 'YouTube', href: '/youtube' },
  { label: 'Updates', href: '/updates' },
  { label: 'Tools', href: '/tools' },
  { label: 'Account', href: '/account' },
];

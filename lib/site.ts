export const SITE_NAME = 'PS99 Values';
export const SITE_DESCRIPTION =
  'Fast, clean Pet Simulator 99 values: item values, trade calculator, giveaways, community and official updates.';
export const SITE_URL: string = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const NAV_LINKS: { label: string; href: string }[] = [
  { label: 'Home', href: '/' },
  { label: 'Values', href: '/values' },
  { label: 'Calculator', href: '/calculator' },
  { label: 'Giveaways', href: '/giveaways' },
  { label: 'Discord', href: '/discord' },
  { label: 'YouTube', href: '/youtube' },
  { label: 'Updates', href: '/updates' },
  { label: 'Tools', href: '/tools' },
];

export const DISCORD_INVITE = 'https://discord.gg/ps99roblox';

import type { Metadata } from 'next';
import { DesignShowcase } from './DesignShowcase';

export const metadata: Metadata = {
  title: 'Design system',
  robots: { index: false, follow: false },
};

export default function DesignPage() {
  return <DesignShowcase />;
}

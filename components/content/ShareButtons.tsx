'use client';

import { useEffect, useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';

interface ShareButtonsProps {
  /** Absolute URL used for the static HTML; replaced by the real page URL once the page is in the browser. */
  url: string;
  title: string;
}

export function ShareButtons({ url, title }: ShareButtonsProps) {
  const [pageUrl, setPageUrl] = useState(url);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    setPageUrl(window.location.href.split('#')[0]);
    setCanShare(typeof navigator.share === 'function');
  }, []);

  const share = async () => {
    try {
      await navigator.share({ title, url: pageUrl });
    } catch {
      // The visitor dismissed the share sheet; nothing to do.
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <CopyButton text={pageUrl} label="Copy link" />
      {canShare && (
        <Button type="button" variant="secondary" size="sm" onClick={share}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Share
        </Button>
      )}
    </div>
  );
}

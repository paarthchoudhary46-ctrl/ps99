import { ShieldCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import type { UpdatePost } from '@/lib/types';

export function SourceBadge({ source }: { source: UpdatePost['source'] }) {
  if (source === 'official') {
    return (
      <Badge tone="success" className="gap-1">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Official
      </Badge>
    );
  }
  return (
    <Badge tone="warning" className="gap-1">
      <Users className="h-3 w-3" aria-hidden="true" />
      Community
    </Badge>
  );
}
